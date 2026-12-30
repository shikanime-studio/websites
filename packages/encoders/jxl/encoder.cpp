// The part of libjxl that Fade needs, as plain functions. `../src/jxl.ts`
// is the other side of it.

#include <jxl/cms.h>
#include <jxl/encode.h>

#include <cstddef>
#include <cstdint>
#include <cstdlib>
#include <vector>

#include <emscripten/emscripten.h>

namespace {

std::vector<uint8_t> output;

// Where a file is made, by what it can fail at. 0 is a file.
enum Failure {
  kNone = 0,
  kCreate = 1,
  kInfo = 2,
  kColor = 3,
  kSettings = 4,
  kExif = 5,
  kPixels = 6,
  kOutput = 7,
};

struct Encoder {
  JxlEncoder* self = JxlEncoderCreate(nullptr);
  ~Encoder() {
    if (self) JxlEncoderDestroy(self);
  }
};

}  // namespace

extern "C" {

EMSCRIPTEN_KEEPALIVE void* jxl_alloc(size_t size) { return malloc(size); }
EMSCRIPTEN_KEEPALIVE void jxl_free(void* memory) { free(memory); }
EMSCRIPTEN_KEEPALIVE const uint8_t* jxl_output() { return output.data(); }
EMSCRIPTEN_KEEPALIVE size_t jxl_output_size() { return output.size(); }
EMSCRIPTEN_KEEPALIVE void jxl_release() {
  std::vector<uint8_t>().swap(output);
}

// `pixels` are red, green, blue and, with 4 `channels`, opacity in 16 bits each,
// from 0 to 65535 whatever `bits` says. `chromaticities` are x and y of white, red, green and blue.
// A `distance` of 0 loses nothing. `gamma` goes with that transfer function.
EMSCRIPTEN_KEEPALIVE int jxl_encode(const uint16_t* pixels, uint32_t width,
                                    uint32_t height, uint32_t channels,
                                    uint32_t bits, const double* chromaticities,
                                    int transfer, double gamma, float peak,
                                    float distance, int effort,
                                    const uint8_t* exif, size_t exif_size) {
  output.clear();
  Encoder encoder;
  JxlEncoder* const self = encoder.self;
  if (!self) return kCreate;
  JxlEncoderSetCms(self, *JxlGetDefaultCms());
  const bool is_lossless = distance <= 0;

  JxlBasicInfo info;
  JxlEncoderInitBasicInfo(&info);
  info.xsize = width;
  info.ysize = height;
  info.bits_per_sample = bits;
  info.uses_original_profile = is_lossless ? JXL_TRUE : JXL_FALSE;
  info.num_color_channels = 3;
  if (channels == 4) {
    info.num_extra_channels = 1;
    info.alpha_bits = bits;
  }
  if (peak > 0) info.intensity_target = peak;
  if (JxlEncoderSetBasicInfo(self, &info) != JXL_ENC_SUCCESS) return kInfo;

  JxlColorEncoding color = {};
  color.color_space = JXL_COLOR_SPACE_RGB;
  color.white_point = JXL_WHITE_POINT_CUSTOM;
  color.primaries = JXL_PRIMARIES_CUSTOM;
  for (int i = 0; i < 2; i++) {
    color.white_point_xy[i] = chromaticities[i];
    color.primaries_red_xy[i] = chromaticities[2 + i];
    color.primaries_green_xy[i] = chromaticities[4 + i];
    color.primaries_blue_xy[i] = chromaticities[6 + i];
  }
  color.transfer_function = static_cast<JxlTransferFunction>(transfer);
  color.gamma = gamma;
  color.rendering_intent = JXL_RENDERING_INTENT_RELATIVE;
  if (JxlEncoderSetColorEncoding(self, &color) != JXL_ENC_SUCCESS) {
    return kColor;
  }

  JxlEncoderFrameSettings* const settings =
      JxlEncoderFrameSettingsCreate(self, nullptr);
  if (!settings ||
      JxlEncoderFrameSettingsSetOption(settings, JXL_ENC_FRAME_SETTING_EFFORT,
                                       effort) != JXL_ENC_SUCCESS ||
      JxlEncoderSetFrameLossless(settings, is_lossless ? JXL_TRUE
                                                       : JXL_FALSE) !=
          JXL_ENC_SUCCESS ||
      JxlEncoderSetFrameDistance(settings, distance) != JXL_ENC_SUCCESS) {
    return kSettings;
  }

  if (exif_size > 0) {
    if (JxlEncoderUseBoxes(self) != JXL_ENC_SUCCESS ||
        JxlEncoderAddBox(self, "Exif", exif, exif_size, JXL_FALSE) !=
            JXL_ENC_SUCCESS) {
      return kExif;
    }
    JxlEncoderCloseBoxes(self);
  }

  const JxlPixelFormat format = {channels, JXL_TYPE_UINT16, JXL_LITTLE_ENDIAN, 0};
  const size_t size = static_cast<size_t>(width) * height * channels * 2;
  if (JxlEncoderAddImageFrame(settings, &format, pixels, size) !=
      JXL_ENC_SUCCESS) {
    return kPixels;
  }
  JxlEncoderCloseInput(self);

  size_t written = 0;
  output.resize(1 << 20);
  for (;;) {
    uint8_t* next = output.data() + written;
    size_t left = output.size() - written;
    const JxlEncoderStatus status = JxlEncoderProcessOutput(self, &next, &left);
    written = output.size() - left;
    if (status == JXL_ENC_SUCCESS) break;
    if (status != JXL_ENC_NEED_MORE_OUTPUT) return kOutput;
    output.resize(output.size() * 2);
  }
  output.resize(written);
  return kNone;
}

}  // extern "C"
