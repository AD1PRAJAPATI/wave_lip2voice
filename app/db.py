import os
import sqlite3

from . import config

_connection = None


def get_connection():
    """One shared sqlite connection for the process. Simple and fine for this app's traffic."""
    global _connection
    if _connection is None:
        os.makedirs(config.DATA_DIR, exist_ok=True)
        _connection = sqlite3.connect(os.path.join(config.DATA_DIR, "wave.db"), check_same_thread=False)
        _connection.row_factory = sqlite3.Row
    return _connection


def init_db():
    conn = get_connection()
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            salt TEXT NOT NULL,
            created_at REAL NOT NULL
        );
        CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            created_at REAL NOT NULL
        );
        CREATE TABLE IF NOT EXISTS voices (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            name TEXT,
            method TEXT,
            created_at REAL NOT NULL
        );
        CREATE TABLE IF NOT EXISTS history (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            translation_id TEXT NOT NULL,
            speech_id TEXT NOT NULL,
            phrase TEXT NOT NULL,
            voice_id TEXT,
            created_at REAL NOT NULL
        );
        CREATE TABLE IF NOT EXISTS feedback (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            translation_id TEXT,
            accuracy TEXT,
            rating INTEGER,
            comment TEXT,
            created_at REAL NOT NULL
        );
        """
    )
    conn.commit()
