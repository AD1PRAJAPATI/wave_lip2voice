"""Where uploaded videos, voice samples and spoken audio are kept.

With S3_BUCKET set, files go to that private S3 bucket. Otherwise they are saved under DATA_DIR.
Either way the database only stores the key, such as "videos/<translation_id>.mp4".
"""

import os
import shutil

from . import config

_s3 = None


def _client():
    global _s3
    if _s3 is None:
        import boto3

        _s3 = boto3.client("s3", region_name=config.AWS_REGION)
    return _s3


def _local_path(key):
    return os.path.join(config.DATA_DIR, *key.split("/"))


def upload(local_file, key, content_type=None):
    """Copies a file from this machine into storage under `key`."""
    if config.S3_BUCKET:
        extra = {"ContentType": content_type} if content_type else None
        _client().upload_file(local_file, config.S3_BUCKET, key, ExtraArgs=extra)
    else:
        destination = _local_path(key)
        os.makedirs(os.path.dirname(destination), exist_ok=True)
        shutil.copyfile(local_file, destination)


def put_bytes(key, data, content_type=None):
    if config.S3_BUCKET:
        extra = {"ContentType": content_type} if content_type else {}
        _client().put_object(Bucket=config.S3_BUCKET, Key=key, Body=data, **extra)
    else:
        destination = _local_path(key)
        os.makedirs(os.path.dirname(destination), exist_ok=True)
        with open(destination, "wb") as out:
            out.write(data)


def download(key, local_file):
    """Copies `key` from storage to a file on this machine, for ffmpeg or the models to read."""
    if config.S3_BUCKET:
        _client().download_file(config.S3_BUCKET, key, local_file)
    else:
        shutil.copyfile(_local_path(key), local_file)


def get_bytes(key):
    """Returns the file's contents, or None if it does not exist."""
    if config.S3_BUCKET:
        try:
            return _client().get_object(Bucket=config.S3_BUCKET, Key=key)["Body"].read()
        except _client().exceptions.NoSuchKey:
            return None
    path = _local_path(key)
    if not os.path.exists(path):
        return None
    with open(path, "rb") as f:
        return f.read()
