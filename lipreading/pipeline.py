import logging
import threading

import torch
import torchvision

from .detector.detector import LandmarksDetector
from .detector.video_process import VideoProcess
from .model import LipReadingModel
from .transforms import VideoTransform

log = logging.getLogger("lipreading")

# The model was trained on clips of up to about 10 seconds at 25 frames per second.
# Longer inputs make the beam search use a lot of GPU memory, so they are cut.
MAX_FRAMES = 25 * 10


class LipReader:
    """Video file in, ranked list of possible phrases out."""

    def __init__(self, checkpoint_path):
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.landmarks_detector = LandmarksDetector()
        self.video_process = VideoProcess(convert_gray=False)
        self.video_transform = VideoTransform()
        self.model = LipReadingModel(checkpoint_path).to(self.device)
        # One video at a time on the GPU, so two requests at once can't run it out of memory.
        self._gpu_lock = threading.Lock()

    def read(self, video_path, top_k=5):
        video = torchvision.io.read_video(video_path, pts_unit="sec")[0].numpy()
        if len(video) > MAX_FRAMES:
            log.info("video has %d frames, keeping the first %d", len(video), MAX_FRAMES)
            video = video[:MAX_FRAMES]
        landmarks = self.landmarks_detector(video)
        mouth_frames = self.video_process(video, landmarks)
        frames = torch.tensor(mouth_frames).permute(0, 3, 1, 2)
        frames = self.video_transform(frames)
        with self._gpu_lock:
            try:
                return self.model.predict(frames.to(self.device), top_k=top_k)
            finally:
                if self.device.type == "cuda":
                    log.info("peak GPU memory for %d frames: %.1f GB", len(frames), torch.cuda.max_memory_allocated() / 1e9)
                    torch.cuda.reset_peak_memory_stats()
                    torch.cuda.empty_cache()
