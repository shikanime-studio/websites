cmake_minimum_required(VERSION 3.16)
project(jxl-encoder CXX C)

set(CMAKE_CXX_STANDARD 17)
set(LIBJXL "" CACHE PATH "A checkout of libjxl")

# Every browser with WebGPU has SIMD.
add_compile_options(-msimd128 -O3)

set(BUILD_SHARED_LIBS OFF CACHE BOOL "" FORCE)
set(BUILD_TESTING OFF CACHE BOOL "" FORCE)
foreach(part TOOLS EXAMPLES BENCHMARK DOXYGEN MANPAGES JNI SJPEG OPENEXR
        TCMALLOC PLUGINS DEVTOOLS COVERAGE FUZZERS TRANSCODE_JPEG)
  set(JPEGXL_ENABLE_${part} OFF CACHE BOOL "" FORCE)
endforeach()
set(JPEGXL_ENABLE_BOXES ON CACHE BOOL "" FORCE)
set(JPEGXL_BUNDLE_LIBPNG OFF CACHE BOOL "" FORCE)
set(JPEGXL_ENABLE_SKCMS ON CACHE BOOL "" FORCE)
set(JPEGXL_FORCE_SYSTEM_BROTLI OFF CACHE BOOL "" FORCE)
set(JPEGXL_FORCE_SYSTEM_HWY OFF CACHE BOOL "" FORCE)
add_subdirectory("${LIBJXL}" libjxl EXCLUDE_FROM_ALL)

add_executable(encoder encoder.cpp)
target_include_directories(encoder PRIVATE "${LIBJXL}/lib/include"
                           "${CMAKE_CURRENT_BINARY_DIR}/libjxl/lib/include")
target_link_libraries(encoder PRIVATE jxl jxl_cms)
# No JavaScript of its own: `../src/jxl.ts` starts it.
set_target_properties(encoder PROPERTIES SUFFIX ".wasm")
target_link_options(encoder PRIVATE -O3 --no-entry -sSTANDALONE_WASM=1
                    -sALLOW_MEMORY_GROWTH=1 -sMAXIMUM_MEMORY=4GB
                    -sSTACK_SIZE=1MB -sFILESYSTEM=0)
