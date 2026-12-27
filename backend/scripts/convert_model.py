"""Export the existing Keras weights to a float32 LiteRT model."""
import os
import pathlib
import tempfile

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")
os.environ.setdefault("TF_NUM_INTRAOP_THREADS", "1")
os.environ.setdefault("TF_NUM_INTEROP_THREADS", "1")
import tensorflow as tf
import numpy as np

model_dir = pathlib.Path(__file__).resolve().parents[1] / "app/model"
model = tf.keras.models.load_model(model_dir / "skin_model.h5", compile=False)
with tempfile.TemporaryDirectory(prefix="medikart-export-") as directory:
    model.export(directory)
    converted = tf.lite.TFLiteConverter.from_saved_model(directory).convert()

interpreter = tf.lite.Interpreter(model_content=converted, num_threads=1)
interpreter.allocate_tensors()
input_index = interpreter.get_input_details()[0]["index"]
output_index = interpreter.get_output_details()[0]["index"]
rng = np.random.default_rng(27)
for sample in (np.zeros((1, 224, 224, 3), np.float32), rng.random((1, 224, 224, 3), dtype=np.float32)):
    expected = model(sample, training=False).numpy()
    interpreter.set_tensor(input_index, sample)
    interpreter.invoke()
    actual = interpreter.get_tensor(output_index)
    np.testing.assert_allclose(actual, expected, rtol=1e-3, atol=1e-5)
    if np.argmax(expected) != np.argmax(actual):
        raise RuntimeError("Converted model changed the predicted class on a synthetic test.")
temporary = model_dir / "skin_model.tflite.tmp"
temporary.write_bytes(converted)
temporary.replace(model_dir / "skin_model.tflite")
print("Model conversion verified on synthetic inputs.")
