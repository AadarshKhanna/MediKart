"""Validate uploaded image bytes without persisting or logging content."""
import io
import sys
import warnings
from PIL import Image
Image.MAX_IMAGE_PIXELS=16_000_000
types={"image/png":"PNG","image/jpeg":"JPEG","image/webp":"WEBP"}
try:
    data=sys.stdin.buffer.read(5*1024*1024+1)
    if not data or len(data)>5*1024*1024: raise ValueError()
    with warnings.catch_warnings():
        warnings.simplefilter("error",Image.DecompressionBombWarning)
        with Image.open(io.BytesIO(data)) as image:
            if image.format!=types.get(sys.argv[1]) or image.width*image.height>Image.MAX_IMAGE_PIXELS or getattr(image,"n_frames",1)!=1: raise ValueError()
            image.verify()
        with Image.open(io.BytesIO(data)) as image: image.load()
except Exception:
    sys.exit(2)
