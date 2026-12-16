"""The four tables from docs/Wave_Backend_Design.pdf: users, voices, translations, suggestions."""

import os

from sqlalchemy import (
    CheckConstraint,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    UniqueConstraint,
    create_engine,
    func,
)

from . import config

metadata = MetaData()

users = Table(
    "users",
    metadata,
    # The Cognito user id ("sub"). Passwords live in Cognito, never here.
    Column("user_id", String(64), primary_key=True),
    Column("username", String(128), nullable=False, unique=True),
    Column("created_at", DateTime(timezone=True), nullable=False, server_default=func.now()),
)

voices = Table(
    "voices",
    metadata,
    Column("voice_id", String(32), primary_key=True),
    Column("user_id", String(64), ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False, index=True),
    Column("type", String(16), nullable=False),
    # Display name shown on the Voice setup screen, e.g. "Recorded voice 1".
    Column("name", String(128)),
    # Storage key of the voice sample (an S3 key on AWS). For the demo voice, the demo recording's path.
    Column("file_path", Text, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False, server_default=func.now()),
    CheckConstraint("type IN ('demo', 'recorded', 'uploaded')", name="voices_type"),
)

translations = Table(
    "translations",
    metadata,
    Column("translation_id", String(32), primary_key=True),
    Column("user_id", String(64), ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False, index=True),
    Column("voice_id", String(32), ForeignKey("voices.voice_id", ondelete="SET NULL")),
    Column("video_path", Text, nullable=False),
    # The suggestion the user picked, exactly as the model wrote it.
    Column("chosen_phrase", Text),
    # What was finally spoken, after any edits.
    Column("final_text", Text),
    Column("audio_path", Text),
    Column("model_version", String(128)),
    Column("time_taken_ms", Integer),
    Column("accuracy", String(8)),
    Column("voice_rating", Integer),
    Column("comment", Text),
    Column("created_at", DateTime(timezone=True), nullable=False, server_default=func.now()),
    CheckConstraint("accuracy IN ('exact', 'edited', 'wrong')", name="translations_accuracy"),
    CheckConstraint("voice_rating BETWEEN 1 AND 5", name="translations_voice_rating"),
)

suggestions = Table(
    "suggestions",
    metadata,
    Column("suggestion_id", Integer, primary_key=True, autoincrement=True),
    Column(
        "translation_id",
        String(32),
        ForeignKey("translations.translation_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    ),
    Column("rank", Integer, nullable=False),
    Column("text", Text, nullable=False),
    Column("confidence", Float, nullable=False),
    UniqueConstraint("translation_id", "rank", name="suggestions_rank"),
    CheckConstraint("rank BETWEEN 1 AND 5", name="suggestions_rank_range"),
)

_engine = None


def get_engine():
    global _engine
    if _engine is None:
        if config.DATABASE_URL.startswith("sqlite:///"):
            os.makedirs(os.path.dirname(config.DATABASE_URL[len("sqlite:///"):]) or ".", exist_ok=True)
        _engine = create_engine(config.DATABASE_URL, pool_pre_ping=True)
    return _engine


def init_db():
    """Creates any missing tables. Safe to run on every start."""
    metadata.create_all(get_engine())
