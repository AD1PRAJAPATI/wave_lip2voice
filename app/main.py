import os
import tempfile
import time
import uuid
from contextlib import asynccontextmanager
from typing import Literal

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy import select

from . import auth, config, db, media, storage, voice

state = {}


@asynccontextmanager
async def lifespan(app):
    db.init_db()
    from lipreading import LipReader

    state["reader"] = LipReader(config.MODEL_PATH)
    yield


app = FastAPI(title="Wave backend", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(auth.router)

VOICE_TYPES = {"record": "recorded", "upload": "uploaded", "demo": "demo"}
VOICE_METHODS = {value: key for key, value in VOICE_TYPES.items()}


def new_id():
    return uuid.uuid4().hex


def epoch(value):
    return value.timestamp() if value else None


def save_upload(upload, path):
    with open(path, "wb") as out:
        while chunk := upload.file.read(1024 * 1024):
            out.write(chunk)


def get_translation(conn, translation_id, user_id):
    row = conn.execute(
        select(db.translations).where(
            db.translations.c.translation_id == translation_id, db.translations.c.user_id == user_id
        )
    ).mappings().first()
    if not row:
        raise HTTPException(404, "Translation not found.")
    return row


def demo_voice_id(conn, user_id):
    """The demo voice is stored as a voice row per user, so ratings can be split by demo vs own voice."""
    row = conn.execute(
        select(db.voices.c.voice_id).where(db.voices.c.user_id == user_id, db.voices.c.type == "demo")
    ).first()
    if row:
        return row.voice_id
    voice_id = new_id()
    conn.execute(
        db.voices.insert().values(
            voice_id=voice_id, user_id=user_id, type="demo", name="Demo voice", file_path=config.DEMO_VOICE_PATH
        )
    )
    return voice_id


class ChooseRequest(BaseModel):
    chosen_phrase: str | None = None
    final_text: str = Field(min_length=1, max_length=500)


class SpeakRequest(BaseModel):
    voice_id: str = "demo"
    # Optional: overrides the phrase saved by /choose.
    text: str | None = Field(default=None, max_length=500)


class FeedbackRequest(BaseModel):
    accuracy: Literal["exact", "edited", "wrong"] | None = None
    voice_rating: int | None = Field(default=None, ge=1, le=5)
    comment: str = Field(default="", max_length=2000)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/voices")
def list_voices(user=Depends(auth.require_user)):
    """Voice setup screen: the current user's saved voices (not the demo voice)."""
    with db.get_engine().connect() as conn:
        rows = conn.execute(
            select(db.voices)
            .where(db.voices.c.user_id == user["id"], db.voices.c.type != "demo")
            .order_by(db.voices.c.created_at)
        ).mappings()
        return [
            {
                "id": row["voice_id"],
                "name": row["name"],
                "type": row["type"],
                "method": VOICE_METHODS[row["type"]],
                "created_at": epoch(row["created_at"]),
            }
            for row in rows
        ]


@app.post("/voices")
def create_voice(
    sample: UploadFile = File(...),
    name: str = Form(None),
    method: Literal["record", "upload"] = Form("upload"),
    user=Depends(auth.require_user),
):
    """Voice setup screen: save a recorded or uploaded voice sample."""
    voice_id = new_id()
    key = f"voices/{voice_id}.wav"
    with tempfile.TemporaryDirectory() as folder:
        raw_path = os.path.join(folder, "sample.raw")
        wav_path = os.path.join(folder, "sample.wav")
        save_upload(sample, raw_path)
        try:
            media.to_wav(raw_path, wav_path)
        except Exception:
            raise HTTPException(400, "Could not read that audio file.")
        storage.upload(wav_path, key, "audio/wav")
    with db.get_engine().begin() as conn:
        conn.execute(
            db.voices.insert().values(
                voice_id=voice_id, user_id=user["id"], type=VOICE_TYPES[method], name=name, file_path=key
            )
        )
    return {"voice_id": voice_id}


@app.post("/translations")
async def create_translation(video: UploadFile = File(...), user=Depends(auth.require_user)):
    """Record screen: read the silent video, save it with its suggestions, and return the possible phrases."""
    translation_id = new_id()
    key = f"videos/{translation_id}.mp4"
    with tempfile.TemporaryDirectory() as folder:
        raw_path = os.path.join(folder, "clip.raw")
        mp4_path = os.path.join(folder, "clip.mp4")
        await run_in_threadpool(save_upload, video, raw_path)
        try:
            await run_in_threadpool(media.to_silent_mp4, raw_path, mp4_path)
            started = time.time()
            phrases = await run_in_threadpool(state["reader"].read, mp4_path, config.TOP_K)
            time_taken_ms = int((time.time() - started) * 1000)
        except Exception as error:
            raise HTTPException(422, f"Could not read lips in this video: {error}")
        await run_in_threadpool(storage.upload, mp4_path, key, "video/mp4")

    ranked = [{"rank": i + 1, "text": p["text"], "confidence": float(p["confidence"])} for i, p in enumerate(phrases)]
    with db.get_engine().begin() as conn:
        conn.execute(
            db.translations.insert().values(
                translation_id=translation_id,
                user_id=user["id"],
                video_path=key,
                model_version=config.MODEL_VERSION,
                time_taken_ms=time_taken_ms,
            )
        )
        if ranked:
            conn.execute(db.suggestions.insert(), [{"translation_id": translation_id, **p} for p in ranked])
    return {"translation_id": translation_id, "phrases": ranked, "time_taken_ms": time_taken_ms}


@app.post("/translations/{translation_id}/choose")
def choose_phrase(translation_id: str, request: ChooseRequest, user=Depends(auth.require_user)):
    """Confirm phrase screen: save the picked suggestion and the (possibly edited) final text."""
    final_text = request.final_text.strip()
    if not final_text:
        raise HTTPException(400, "The phrase is empty.")
    with db.get_engine().begin() as conn:
        get_translation(conn, translation_id, user["id"])
        conn.execute(
            db.translations.update()
            .where(db.translations.c.translation_id == translation_id)
            .values(chosen_phrase=request.chosen_phrase, final_text=final_text)
        )
    return {"translation_id": translation_id, "chosen_phrase": request.chosen_phrase, "final_text": final_text}


@app.post("/translations/{translation_id}/speak")
def speak_translation(translation_id: str, request: SpeakRequest, user=Depends(auth.require_user)):
    """Spoken in your voice screen: say the final phrase in the chosen voice. Returns a wav file."""
    with db.get_engine().begin() as conn:
        translation = get_translation(conn, translation_id, user["id"])
        text = (request.text or translation["final_text"] or "").strip()
        if not text:
            raise HTTPException(400, "Choose a phrase before speaking it.")
        if request.voice_id == "demo":
            voice_id, sample_key = demo_voice_id(conn, user["id"]), None
        else:
            row = conn.execute(
                select(db.voices).where(db.voices.c.voice_id == request.voice_id, db.voices.c.user_id == user["id"])
            ).mappings().first()
            if not row:
                raise HTTPException(404, "Voice not found.")
            voice_id = row["voice_id"]
            sample_key = None if row["type"] == "demo" else row["file_path"]

    with tempfile.TemporaryDirectory() as folder:
        if sample_key is None:
            sample_path = config.DEMO_VOICE_PATH
            if not os.path.exists(sample_path):
                raise HTTPException(404, "The demo voice is not installed on the server.")
        else:
            sample_path = os.path.join(folder, "voice.wav")
            try:
                storage.download(sample_key, sample_path)
            except Exception:
                raise HTTPException(404, "That voice sample is no longer available.")
        try:
            wav_bytes = voice.speak(text, sample_path)
        except Exception as error:
            raise HTTPException(502, str(error))

    audio_key = f"speech/{translation_id}.wav"
    storage.put_bytes(audio_key, wav_bytes, "audio/wav")
    values = {"voice_id": voice_id, "audio_path": audio_key}
    if request.text:
        values["final_text"] = text
    with db.get_engine().begin() as conn:
        conn.execute(
            db.translations.update().where(db.translations.c.translation_id == translation_id).values(**values)
        )
    return Response(wav_bytes, media_type="audio/wav")


@app.get("/translations/{translation_id}/audio")
def translation_audio(translation_id: str, user=Depends(auth.require_user)):
    """History screen: replay the audio that was spoken for this translation."""
    with db.get_engine().connect() as conn:
        translation = get_translation(conn, translation_id, user["id"])
    data = storage.get_bytes(translation["audio_path"]) if translation["audio_path"] else None
    if data is None:
        raise HTTPException(404, "That recording is no longer available.")
    return Response(data, media_type="audio/wav")


@app.post("/translations/{translation_id}/feedback")
def save_feedback(translation_id: str, request: FeedbackRequest, user=Depends(auth.require_user)):
    """Feedback screen: accuracy (exact / edited / wrong), voice stars (1 to 5) and a comment."""
    with db.get_engine().begin() as conn:
        get_translation(conn, translation_id, user["id"])
        conn.execute(
            db.translations.update()
            .where(db.translations.c.translation_id == translation_id)
            .values(accuracy=request.accuracy, voice_rating=request.voice_rating, comment=request.comment or None)
        )
    return {"translation_id": translation_id}


@app.get("/history")
def list_history(user=Depends(auth.require_user)):
    """History screen: phrases this user has heard spoken, most recent first."""
    t = db.translations
    with db.get_engine().connect() as conn:
        rows = conn.execute(
            select(t.c.translation_id, t.c.final_text, t.c.voice_id, t.c.created_at)
            .where(t.c.user_id == user["id"], t.c.audio_path.is_not(None))
            .order_by(t.c.created_at.desc())
        ).mappings()
        return [
            {
                "id": row["translation_id"],
                "translation_id": row["translation_id"],
                "phrase": row["final_text"],
                "voice_id": row["voice_id"],
                "created_at": epoch(row["created_at"]),
            }
            for row in rows
        ]

