import io

import pytest
from data_import.models import IMAGE_EXTENSIONS, MEDIA_EXTENSIONS
from data_import.tiff_transcode import transcode_tiff_file_upload, transcode_tiff_to_png_bytes
from data_import.uploader import create_file_upload
from django.conf import settings
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from projects.tests.factories import ProjectFactory

pytestmark = pytest.mark.django_db


def _tiff_bytes(mode='RGB', size=(4, 3)):
    buffer = io.BytesIO()
    Image.new(mode, size).save(buffer, format='TIFF')
    return buffer.getvalue()


def _tiff_bytes_16bit_gradient(size=(64, 64)):
    import numpy as np

    array = np.linspace(0, 65535, size[0] * size[1], dtype=np.uint16).reshape(size[1], size[0])
    buffer = io.BytesIO()
    Image.fromarray(array).save(buffer, format='TIFF')
    return buffer.getvalue()


@pytest.fixture
def project():
    return ProjectFactory()


class TestTiffWhitelists:
    def test_tiff_extensions_are_supported(self):
        assert '.tif' in settings.SUPPORTED_EXTENSIONS
        assert '.tiff' in settings.SUPPORTED_EXTENSIONS

    def test_tiff_is_recognized_as_image_media(self):
        assert '.tif' in IMAGE_EXTENSIONS
        assert '.tiff' in IMAGE_EXTENSIONS
        assert '.tif' in MEDIA_EXTENSIONS
        assert '.tiff' in MEDIA_EXTENSIONS


class TestTiffTranscodeUpload:
    def test_upload_tif_is_converted_to_png(self, project):
        upload = create_file_upload(project.created_by, project, SimpleUploadedFile('scan.tif', _tiff_bytes()))
        assert upload.file.name.endswith('.png')
        assert upload.format == '.png'
        with Image.open(upload.file.open('rb')) as converted:
            assert converted.format == 'PNG'
            assert converted.size == (4, 3)

    def test_upload_tiff_alias_is_converted(self, project):
        upload = create_file_upload(project.created_by, project, SimpleUploadedFile('scan.tiff', _tiff_bytes()))
        assert upload.file.name.endswith('.png')

    def test_16bit_tif_is_rescaled_to_8bit(self, project):
        import numpy as np

        upload = create_file_upload(
            project.created_by, project, SimpleUploadedFile('dem.tif', _tiff_bytes_16bit_gradient())
        )
        assert upload.file.name.endswith('.png')
        with Image.open(upload.file.open('rb')) as converted:
            assert converted.mode == 'L'
            low, high = converted.getextrema()
            assert low < 10
            assert high > 245

    def test_corrupt_tif_keeps_original_file(self, project):
        upload = create_file_upload(project.created_by, project, SimpleUploadedFile('broken.tif', b'not a tiff'))
        assert upload.file.name.endswith('.tif')

    def test_non_tif_upload_untouched(self, project):
        upload = create_file_upload(project.created_by, project, SimpleUploadedFile('photo.jpg', b'jpeg-bytes'))
        assert upload.file.name.endswith('.jpg')


class TestTranscodeHelpers:
    def test_transcode_respects_max_side(self):
        png_bytes = transcode_tiff_to_png_bytes(io.BytesIO(_tiff_bytes(size=(200, 100))), max_side=50)
        with Image.open(io.BytesIO(png_bytes)) as converted:
            assert converted.format == 'PNG'
            assert max(converted.size) == 50
            assert converted.size == (50, 25)

    def test_transcode_invalid_image_raises(self):
        with pytest.raises(Exception):
            transcode_tiff_to_png_bytes(io.BytesIO(b'not a tiff'), max_side=100)
