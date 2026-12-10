"""This file and its contents are licensed under the Apache License 2.0. Please see the included NOTICE for copyright information and LICENSE for a copy of the license.

TIFF -> PNG transcoding for uploaded annotation files.

Browsers cannot render TIFF images (<img> has no TIFF decoder in Chrome,
Firefox and Safari), so uploaded .tif/.tiff files are converted to 8-bit PNG
during import. 16-bit single-band rasters (common in remote-sensing GeoTIFF,
e.g. satellite imagery) are rescaled to the full 8-bit range instead of being
clamped to near-black, and oversized rasters are downscaled so the converted
PNG stays usable in the annotation canvas.
"""
import io
import logging
import os

logger = logging.getLogger(__name__)

TIFF_EXTENSIONS = {'.tif', '.tiff'}


def is_tiff_name(name):
    _, ext = os.path.splitext(name or '')
    return ext.lower() in TIFF_EXTENSIONS


def transcode_tiff_to_png_bytes(file_obj, max_side=None):
    """Convert a TIFF read from a binary stream into PNG bytes.

    16-bit single-channel data is rescaled to the full 0-255 range; other
    non-browser-friendly modes are reduced to L/RGB/RGBA.
    """
    from PIL import Image

    with Image.open(file_obj) as source:
        source.load()
        if max_side is None:
            max_side = _default_max_side()
        if max_side and max(source.size) > max_side:
            source.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)
        image = _normalize_mode(source)
    return _encode_png(image)


def _default_max_side():
    try:
        from django.conf import settings

        return getattr(settings, 'TIFF_TRANSCODE_MAX_SIDE', 8192)
    except Exception:
        return 8192


def _normalize_mode(image):
    mode = image.mode
    if mode == 'I' or mode.startswith('I;'):
        return _rescale_int_to_uint8(image)
    if mode == 'P':
        return image.convert('RGBA' if 'transparency' in image.info else 'RGB')
    if mode in ('LA', 'PA'):
        return image.convert('RGBA')
    if mode not in ('L', 'RGB', 'RGBA'):
        return image.convert('RGB')
    return image


def _rescale_int_to_uint8(image):
    """Rescale a 16-bit single-channel image to an 8-bit grayscale PNG.

    Remote-sensing data often uses only a small part of the 16-bit range;
    clamping would render it almost black, so stretch min/max to 0-255.
    """
    import numpy as np
    from PIL import Image

    array = np.asarray(image).astype(np.float32)
    low = float(array.min())
    high = float(array.max())
    if high > low:
        array = (array - low) * (255.0 / (high - low))
    return Image.fromarray(array.astype(np.uint8), mode='L')


def _encode_png(image):
    buffer = io.BytesIO()
    image.save(buffer, format='PNG')
    return buffer.getvalue()


def transcode_tiff_file_upload(file_upload):
    """Replace an uploaded .tif/.tiff FileUpload with a converted PNG in place.

    Django storage keeps the previous file on disk when the field is re-saved,
    so the original TIFF blob remains available in MEDIA_ROOT while the
    FileUpload record (and therefore every task built from it) points at the
    browser-renderable PNG. Conversion failures are logged and leave the
    original file untouched, so the import itself never fails because of it.
    """
    if not is_tiff_name(file_upload.file.name):
        return file_upload

    try:
        import PIL  # noqa: F401
    except ImportError:
        logger.warning('TIFF upload %s left unconverted: Pillow is not installed', file_upload.file.name)
        return file_upload

    original_name = file_upload.file.name
    try:
        with file_upload.file.open('rb') as file_obj:
            png_bytes = transcode_tiff_to_png_bytes(file_obj)
    except Exception:
        logger.exception('TIFF transcode failed for %s, keeping the original file', original_name)
        return file_upload

    from django.core.files.base import ContentFile

    base_name = os.path.splitext(os.path.basename(original_name))[0]
    file_upload.file.save(f'{base_name}.png', ContentFile(png_bytes), save=True)
    logger.info('Converted TIFF upload %s to %s', original_name, file_upload.file.name)
    return file_upload
