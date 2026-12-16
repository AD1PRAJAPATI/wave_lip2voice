"""API tests with the models, Cognito and VoiceCraft replaced by stand-ins.

Run from the repo root:
    pip install -r requirements-dev.txt
    pytest tests

By default the database is a temporary SQLite file and files go to a temporary folder.
To test against Postgres, set TEST_DATABASE_URL, e.g. postgresql+psycopg://postgres@localhost/wave_test
To test S3 storage against a fake S3, set TEST_S3=1 (needs moto).
"""

import importlib
import os
import sys
import time
import types

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa

POOL_ID = "us-east-2_TestPool"
CLIENT_ID = "test-client"
ISSUER = f"https://cognito-idp.us-east-2.amazonaws.com/{POOL_ID}"
PRIVATE_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)

PHRASES = [
    {"text": "i would like some water", "confidence": 0.5},
    {"text": "i would like some waiter", "confidence": 0.2},
    {"text": "i like some water", "confidence": 0.15},
    {"text": "would like water", "confidence": 0.1},
    {"text": "like some water", "confidence": 0.05},
]


class FakeReader:
    def __init__(self, path):
        pass

    def read(self, video_path, top_k=5):
        assert os.path.getsize(video_path) > 0
        return PHRASES[:top_k]


def make_token(sub="user-1", username="margaret_h", client_id=CLIENT_ID, token_use="access", expires_in=3600):
    claims = {
        "sub": sub,
        "username": username,
        "client_id": client_id,
        "token_use": token_use,
        "iss": ISSUER,
        "exp": int(time.time()) + expires_in,
    }
    return jwt.encode(claims, PRIVATE_KEY, algorithm="RS256")


def bearer(**kwargs):
    return {"Authorization": f"Bearer {make_token(**kwargs)}"}


@pytest.fixture()
def client(tmp_path, monkeypatch):
    from fastapi.testclient import TestClient

    monkeypatch.setenv("DATA_DIR", str(tmp_path / "data"))
    monkeypatch.setenv("DATABASE_URL", os.environ.get("TEST_DATABASE_URL", f"sqlite:///{tmp_path}/wave.db"))
    monkeypatch.setenv("COGNITO_USER_POOL_ID", POOL_ID)
    monkeypatch.setenv("COGNITO_APP_CLIENT_ID", CLIENT_ID)
    monkeypatch.setenv("AWS_REGION", "us-east-2")
    demo = tmp_path / "demo.wav"
    demo.write_bytes(b"RIFFdemo")
    monkeypatch.setenv("DEMO_VOICE_PATH", str(demo))
    monkeypatch.setitem(sys.modules, "lipreading", types.SimpleNamespace(LipReader=FakeReader))

    s3_mock = None
    if os.environ.get("TEST_S3"):
        import boto3
        from moto import mock_aws

        monkeypatch.setenv("S3_BUCKET", "wave-test")
        monkeypatch.setenv("AWS_ACCESS_KEY_ID", "test")
        monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "test")
        s3_mock = mock_aws()
        s3_mock.start()
        boto3.client("s3", region_name="us-east-2").create_bucket(
            Bucket="wave-test", CreateBucketConfiguration={"LocationConstraint": "us-east-2"}
        )
    else:
        monkeypatch.delenv("S3_BUCKET", raising=False)

    from app import auth, config, db, main, media, storage, voice

    for module in (config, db, storage, auth, media, voice, main):
        importlib.reload(module)
    if os.environ.get("TEST_DATABASE_URL"):
        db.metadata.drop_all(db.get_engine())

    monkeypatch.setattr(auth, "_signing_key", lambda token: PRIVATE_KEY.public_key())
    monkeypatch.setattr(media, "to_silent_mp4", lambda src, dst: open(dst, "wb").write(open(src, "rb").read()))
    monkeypatch.setattr(media, "to_wav", lambda src, dst: open(dst, "wb").write(open(src, "rb").read()))
    spoken = []

    def fake_speak(text, sample_path):
        spoken.append((text, open(sample_path, "rb").read()))
        return b"RIFFspeech:" + text.encode()

    monkeypatch.setattr(voice, "speak", fake_speak)

    with TestClient(main.app) as test_client:
        test_client.spoken = spoken
        test_client.db = db
        yield test_client
    db.get_engine().dispose()
    if s3_mock:
        s3_mock.stop()


def translate(client, headers):
    response = client.post("/translations", files={"video": ("clip.webm", b"fake video", "video/webm")}, headers=headers)
    assert response.status_code == 200, response.text
    return response.json()


def test_requires_a_valid_cognito_token(client):
    assert client.get("/me").status_code == 401
    assert client.get("/me", headers={"Authorization": "Bearer nonsense"}).status_code == 401
    assert client.get("/me", headers=bearer(client_id="other-app")).status_code == 401
    assert client.get("/me", headers=bearer(token_use="id")).status_code == 401
    assert client.get("/me", headers=bearer(expires_in=-10)).status_code == 401
    response = client.get("/me", headers=bearer())
    assert response.json() == {"user_id": "user-1", "username": "margaret_h"}


def test_full_flow_is_saved_in_the_four_tables(client):
    headers = bearer()
    voice_id = client.post(
        "/voices", files={"sample": ("s.wav", b"my voice", "audio/wav")}, data={"name": "Recorded voice 1", "method": "record"},
        headers=headers,
    ).json()["voice_id"]
    voices = client.get("/voices", headers=headers).json()
    assert [(v["id"], v["type"], v["method"], v["name"]) for v in voices] == [
        (voice_id, "recorded", "record", "Recorded voice 1")
    ]

    result = translate(client, headers)
    assert [p["rank"] for p in result["phrases"]] == [1, 2, 3, 4, 5]
    tid = result["translation_id"]

    response = client.post(
        f"/translations/{tid}/choose",
        json={"chosen_phrase": "i would like some water", "final_text": "I would like some water, please."},
        headers=headers,
    )
    assert response.status_code == 200, response.text

    response = client.post(f"/translations/{tid}/speak", json={"voice_id": voice_id}, headers=headers)
    assert response.status_code == 200
    assert response.content == b"RIFFspeech:I would like some water, please."
    assert client.spoken[-1] == ("I would like some water, please.", b"my voice")

    response = client.post(
        f"/translations/{tid}/feedback", json={"accuracy": "edited", "voice_rating": 4, "comment": "nice"}, headers=headers
    )
    assert response.status_code == 200, response.text

    history = client.get("/history", headers=headers).json()
    assert [(h["id"], h["phrase"], h["voice_id"]) for h in history] == [
        (tid, "I would like some water, please.", voice_id)
    ]
    audio = client.get(f"/translations/{tid}/audio", headers=headers)
    assert audio.content == b"RIFFspeech:I would like some water, please."

    db = client.db
    with db.get_engine().connect() as conn:
        row = conn.execute(db.translations.select()).mappings().one()
        assert row["user_id"] == "user-1"
        assert row["video_path"] == f"videos/{tid}.mp4"
        assert row["audio_path"] == f"speech/{tid}.wav"
        assert row["chosen_phrase"] == "i would like some water"
        assert (row["accuracy"], row["voice_rating"], row["comment"]) == ("edited", 4, "nice")
        assert row["model_version"] and row["time_taken_ms"] is not None
        ranks = conn.execute(db.suggestions.select().order_by(db.suggestions.c.rank)).mappings().all()
        assert [(s["rank"], s["text"]) for s in ranks] == [(i + 1, p["text"]) for i, p in enumerate(PHRASES)]
        assert conn.execute(db.users.select()).mappings().one()["username"] == "margaret_h"


def test_demo_voice_gets_its_own_voice_row(client):
    headers = bearer()
    tid = translate(client, headers)["translation_id"]
    client.post(f"/translations/{tid}/choose", json={"chosen_phrase": "x", "final_text": "hello"}, headers=headers)
    response = client.post(f"/translations/{tid}/speak", json={"voice_id": "demo"}, headers=headers)
    assert response.status_code == 200, response.text
    assert client.spoken[-1] == ("hello", b"RIFFdemo")
    db = client.db
    with db.get_engine().connect() as conn:
        demo = conn.execute(db.voices.select()).mappings().one()
        assert demo["type"] == "demo"
        assert conn.execute(db.translations.select()).mappings().one()["voice_id"] == demo["voice_id"]
    # The demo voice is not listed among the user's own voices.
    assert client.get("/voices", headers=headers).json() == []


def test_users_cannot_see_each_others_translations(client):
    tid = translate(client, bearer())["translation_id"]
    other = bearer(sub="user-2", username="someone_else")
    assert client.post(f"/translations/{tid}/choose", json={"final_text": "hi"}, headers=other).status_code == 404
    assert client.post(f"/translations/{tid}/feedback", json={"accuracy": "exact"}, headers=other).status_code == 404
    assert client.get(f"/translations/{tid}/audio", headers=other).status_code == 404
    assert client.get("/history", headers=other).json() == []


def test_rejects_bad_input(client):
    headers = bearer()
    tid = translate(client, headers)["translation_id"]
    assert client.post(f"/translations/{tid}/speak", json={"voice_id": "demo"}, headers=headers).status_code == 400
    assert client.post(f"/translations/{tid}/feedback", json={"accuracy": "great"}, headers=headers).status_code == 422
    assert client.post(f"/translations/{tid}/feedback", json={"voice_rating": 6}, headers=headers).status_code == 422
    assert client.post(f"/translations/{tid}/choose", json={"final_text": "   "}, headers=headers).status_code == 400
    client.post(f"/translations/{tid}/choose", json={"final_text": "hello"}, headers=headers)
    assert client.post(f"/translations/{tid}/speak", json={"voice_id": "nope"}, headers=headers).status_code == 404
