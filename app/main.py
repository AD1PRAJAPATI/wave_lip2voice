import os
import shutil
import time
import uuid
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel

from lipreading import LipReader

from . import auth, config, db, media, voice

state = {}


@asynccontextmanager
async def lifespan(app):
    for folder in ("videos", "voices", "speech"):
        os.makedirs(os.path.join(config.DATA_DIR, folder), exist_ok=True)
    db.init_db()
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


def data_path(folder, name):
    return os.path.join(config.DATA_DIR, folder, name)


def save_upload(upload, path):
    with open(path, "wb") as out:
        shutil.copyfileobj(upload.file, out)


class SpeakRequest(BaseModel):
    text: str
    voice_id: str = "demo"


class FeedbackRequest(BaseModel):
    translation_id: str | None = None
    accuracy: str | None = None
    rating: int | None = None
    comment: str = ""


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/voices")
def list_voices(user=Depends(auth.require_user)):
    """Voice setup screen: the current user's previously saved voices."""
    rows = db.get_connection().execute(
        "SELECT id, name, method, created_at FROM voices WHERE user_id = ? ORDER BY created_at", (user["id"],)
    ).fetchall()
    return [dict(row) for row in rows]


@app.post("/voices")
def create_voice(
    sample: UploadFile = File(...),
    name: str = Form(None),
    method: str = Form("upload"),
    user=Depends(auth.require_user),
):
    """Voice setup screen: save a recorded or uploaded voice sample."""
    voice_id = uuid.uuid4().hex
    raw_path = data_path("voices", f"{voice_id}.raw")
    save_upload(sample, raw_path)
    try:
        media.to_wav(raw_path, data_path("voices", f"{voice_id}.wav"))
    except Exception:
        raise HTTPException(400, "Could not read that audio file.")
    finally:
        os.remove(raw_path)
    db.get_connection().execute(
        "INSERT INTO voices (id, user_id, name, method, created_at) VALUES (?, ?, ?, ?, ?)",
        (voice_id, user["id"], name, method, time.time()),
    )
    db.get_connection().commit()
    return {"voice_id": voice_id}


@app.post("/translations")
def create_translation(video: UploadFile = File(...), user=Depends(auth.require_user)):
    """Record screen: read the silent video and return the possible phrases."""
    translation_id = uuid.uuid4().hex
    raw_path = data_path("videos", f"{translation_id}.raw")
    mp4_path = data_path("videos", f"{translation_id}.mp4")
    save_upload(video, raw_path)
    try:
        media.to_silent_mp4(raw_path, mp4_path)
        started = time.time()
        phrases = state["reader"].read(mp4_path, top_k=config.TOP_K)
    except Exception as error:
        raise HTTPException(422, f"Could not read lips in this video: {error}")
    finally:
        os.remove(raw_path)
    return {
        "translation_id": translation_id,
        "phrases": [{"rank": i + 1, **p} for i, p in enumerate(phrases)],
        "time_taken_ms": int((time.time() - started) * 1000),
    }


@app.post("/translations/{translation_id}/speak")
def speak_translation(translation_id: str, request: SpeakRequest, user=Depends(auth.require_user)):
    """Speak screen: say the chosen phrase in the user's voice. Returns a wav file."""
    sample_path = (
        config.DEMO_VOICE_PATH if request.voice_id == "demo" else data_path("voices", f"{request.voice_id}.wav")
    )
    if not os.path.exists(sample_path):
        raise HTTPException(404, "Voice not found.")
    try:
        wav_bytes = voice.speak(request.text, sample_path)
    except Exception as error:
        raise HTTPException(502, str(error))
    speech_id = uuid.uuid4().hex
    out_path = data_path("speech", f"{speech_id}.wav")
    with open(out_path, "wb") as out:
        out.write(wav_bytes)
    db.get_connection().execute(
        "INSERT INTO history (id, user_id, translation_id, speech_id, phrase, voice_id, created_at) "
        "VALUES (?, ?, ?, ?, ?, ?, ?)",
        (uuid.uuid4().hex, user["id"], translation_id, speech_id, request.text, request.voice_id, time.time()),
    )
    db.get_connection().commit()
    return FileResponse(out_path, media_type="audio/wav")


@app.get("/history")
def list_history(user=Depends(auth.require_user)):
    """History screen: phrases this user has actually heard spoken, most recent first."""
    rows = db.get_connection().execute(
        "SELECT id, translation_id, phrase, voice_id, created_at FROM history WHERE user_id = ? "
        "ORDER BY created_at DESC",
        (user["id"],),
    ).fetchall()
    return [dict(row) for row in rows]


@app.get("/history/{history_id}/speech")
def history_speech(history_id: str, user=Depends(auth.require_user)):
    """History screen: replay the audio behind one of this user's saved phrases."""
    row = db.get_connection().execute(
        "SELECT speech_id FROM history WHERE id = ? AND user_id = ?", (history_id, user["id"])
    ).fetchone()
    if not row:
        raise HTTPException(404, "History entry not found.")
    speech_path = data_path("speech", f"{row['speech_id']}.wav")
    if not os.path.exists(speech_path):
        raise HTTPException(404, "That recording is no longer available.")
    return FileResponse(speech_path, media_type="audio/wav")


@app.post("/feedback", status_code=201)
def create_feedback(request: FeedbackRequest, user=Depends(auth.require_user)):
    """Feedback screen: optional accuracy/rating/comment about a translation."""
    feedback_id = uuid.uuid4().hex
    db.get_connection().execute(
        "INSERT INTO feedback (id, user_id, translation_id, accuracy, rating, comment, created_at) "
        "VALUES (?, ?, ?, ?, ?, ?, ?)",
        (feedback_id, user["id"], request.translation_id, request.accuracy, request.rating, request.comment, time.time()),
    )
    db.get_connection().commit()
    return {"id": feedback_id}
