"""Run the existing image classifier using a lightweight CPU-only runtime."""
import io
import json
import pathlib
import sys
import warnings

import numpy as np
from PIL import Image
from ai_edge_litert.interpreter import Interpreter

MODEL_DIR = pathlib.Path(__file__).resolve().parent
MAX_BYTES = 5 * 1024 * 1024
Image.MAX_IMAGE_PIXELS = 16_000_000

def infer(image_bytes):
    if len(image_bytes) > MAX_BYTES:
        raise ValueError("Image exceeds upload limit.")
    with warnings.catch_warnings():
        warnings.simplefilter("error", Image.DecompressionBombWarning)
        with Image.open(io.BytesIO(image_bytes)) as source:
            if source.format not in {"JPEG", "PNG", "WEBP"}:
                raise ValueError("Unsupported image format.")
            if source.width * source.height > Image.MAX_IMAGE_PIXELS or getattr(source, "n_frames", 1) != 1:
                raise ValueError("Image exceeds pixel limit or is animated.")
            image = source.convert("RGB").resize((224, 224), Image.Resampling.NEAREST)
    image_array = np.asarray(image, dtype=np.float32)[None, ...] / np.float32(255)
    model = Interpreter(model_path=str(MODEL_DIR / "skin_model.tflite"), num_threads=1)
    model.allocate_tensors()
    model.set_tensor(model.get_input_details()[0]["index"], image_array)
    model.invoke()
    predictions = model.get_tensor(model.get_output_details()[0]["index"])[0]
    with (MODEL_DIR / "labels.json").open() as labels_file:
        labels = {index: label for label, index in json.load(labels_file).items()}
    index = int(np.argmax(predictions))
    return {
        "disease": labels[index],
        "confidence": float(predictions[index]),
        "suggestion": "Educational prototype only. This model output is not a medical diagnosis; consult a qualified healthcare professional."
    }

if __name__ == "__main__":
    if sys.argv[1:] == ["--self-test"]:
        sample = io.BytesIO()
        Image.new("RGB", (224, 224)).save(sample, "PNG")
        infer(sample.getvalue())
        print("Inference runtime self-test passed.")
    else:
        try:
            result = infer(sys.stdin.buffer.read(MAX_BYTES + 1))
            print(json.dumps(result, allow_nan=False))
        except (ValueError, OSError, Image.DecompressionBombWarning, Image.DecompressionBombError):
            print("Invalid or unsupported image.", file=sys.stderr)
            sys.exit(2)
