import subprocess


def to_silent_mp4(src, dst, max_seconds=10):
    """Re-encodes any phone/browser video to a plain 25 fps mp4 without audio, which is what the lipreading
    model was trained on. Browser recordings often report odd frame rates (up to 1000 fps), which would
    otherwise turn a few seconds into thousands of frames."""
    subprocess.run(
        ["ffmpeg", "-y", "-i", src, "-t", str(max_seconds), "-vf", "fps=25", "-c:v", "libx264", "-pix_fmt", "yuv420p",
         "-preset", "fast", "-crf", "22", "-an", dst],
        check=True, capture_output=True,
    )


def to_wav(src, dst, max_seconds=10):
    """Converts a voice sample to mono 16 kHz wav, the format VoiceCraft expects."""
    subprocess.run(
        ["ffmpeg", "-y", "-i", src, "-t", str(max_seconds), "-vn", "-ac", "1", "-ar", "16000", dst],
        check=True, capture_output=True,
    )
