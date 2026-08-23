"""
=============================================================================
PredictX - Hugging Face Whisper Speech-To-Text (STT) Engine
=============================================================================
Loads 'openai/whisper-small' model via transformers.pipeline on startup.
Performs audio ingestion, resampling to 16kHz mono, and transcription
into native script (Telugu, Hindi, English) using generate_kwargs={"task": "transcribe"}.
"""

import os
import io
import time
import numpy as np
from typing import Dict, Any, Optional

# Lazy/cached pipeline instance
_transcriber = None
_model_loading_error = None
_device = None


def get_device() -> str:
    """Detect CUDA availability."""
    global _device
    if _device is None:
        try:
            import torch
            _device = "cuda:0" if torch.cuda.is_available() else "cpu"
        except Exception:
            _device = "cpu"
    return _device


def load_whisper_pipeline():
    """Load the Hugging Face Whisper model pipeline once."""
    global _transcriber, _model_loading_error
    if _transcriber is not None:
        return _transcriber, None

    if _model_loading_error is not None:
        return None, _model_loading_error

    try:
        import torch
        from transformers import pipeline

        device = get_device()
        print(f"[WHISPER STT] Initializing 'openai/whisper-small' on device: {device}...")
        start_t = time.time()

        # Choose dtype based on device
        torch_dtype = torch.float16 if device.startswith("cuda") else torch.float32

        _transcriber = pipeline(
            "automatic-speech-recognition",
            model="openai/whisper-small",
            dtype=torch_dtype,
            device=device
        )
        elapsed = time.time() - start_t
        print(f"[WHISPER STT] 'openai/whisper-small' successfully loaded in {elapsed:.2f}s on {device}.")
        return _transcriber, None
    except Exception as e:
        _model_loading_error = str(e)
        print(f"[WHISPER STT ERROR] Failed to load Whisper pipeline: {e}")
        return None, str(e)


def process_audio_bytes(audio_bytes: bytes) -> Optional[np.ndarray]:
    """
    Decodes audio bytes (WAV/WebM/OGG/MP3) and ensures it is converted to
    a 16,000 Hz, 1-channel (mono) float32 numpy array.
    """
    if not audio_bytes or len(audio_bytes) < 100:
        return None

    try:
        import soundfile as sf
        import librosa

        # Try reading directly with soundfile
        audio_stream = io.BytesIO(audio_bytes)
        data, samplerate = sf.read(audio_stream)

        # Convert stereo/multi-channel to mono
        if len(data.shape) > 1:
            data = data.mean(axis=1)

        # Convert to float32
        data = data.astype(np.float32)

        # Resample to 16,000 Hz if needed
        if samplerate != 16000:
            data = librosa.resample(data, orig_sr=samplerate, target_sr=16000)

        # Normalize amplitude if not silent
        max_val = np.max(np.abs(data))
        if max_val > 0.0001:
            data = data / max_val * 0.95

        return data
    except Exception as sf_err:
        # Fallback using librosa
        try:
            import librosa
            audio_stream = io.BytesIO(audio_bytes)
            data, _ = librosa.load(audio_stream, sr=16000, mono=True)
            return data.astype(np.float32)
        except Exception as e:
            print(f"[WHISPER STT] Audio decode error: {e} (sf_err: {sf_err})")
            return None


def transcribe_speech(audio_bytes: bytes, language: str = None) -> Dict[str, Any]:
    """
    Transcribe audio bytes to text using Hugging Face Whisper.
    Strictly uses task="transcribe" to produce native script (Telugu/Hindi/English).
    """
    transcriber, err = load_whisper_pipeline()
    if transcriber is None:
        return {
            "status": "error",
            "message": f"Whisper ASR model is initializing or not ready. Please try again in a moment.",
            "text": ""
        }

    # Preprocess audio to 16kHz mono float32
    audio_array = process_audio_bytes(audio_bytes)
    if audio_array is None or len(audio_array) < 1600:  # Less than 0.1s
        return {
            "status": "warning",
            "message": "Recording was too short or empty. Please speak clearly into your microphone.",
            "text": ""
        }

    try:
        # Configure transcription task
        generate_kwargs = {
            "task": "transcribe"
        }

        # If explicit language provided, bind it
        if language:
            lang_clean = str(language).lower().strip()
            if "te" in lang_clean or "telugu" in lang_clean:
                generate_kwargs["language"] = "telugu"
            elif "hi" in lang_clean or "hindi" in lang_clean:
                generate_kwargs["language"] = "hindi"
            elif "en" in lang_clean or "english" in lang_clean:
                generate_kwargs["language"] = "english"

        # Run inference
        result = transcriber(
            {"raw": audio_array, "sampling_rate": 16000},
            generate_kwargs=generate_kwargs
        )

        recognized_text = result.get("text", "").strip()

        if not recognized_text:
            return {
                "status": "warning",
                "message": "No recognizable speech detected. Please speak closer to your microphone.",
                "text": ""
            }

        return {
            "status": "success",
            "text": recognized_text,
            "language": language or "auto"
        }

    except Exception as e:
        print(f"[WHISPER STT INFERENCE ERROR]: {e}")
        return {
            "status": "error",
            "message": "Speech transcription encountered an unexpected error. Please try again.",
            "text": ""
        }
