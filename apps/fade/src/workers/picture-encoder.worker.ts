import { serveEncoderWorker } from "@shikanime-studio/images/encoder";

// AVIF and JPEG XL take seconds, in which the photo on screen has to be drawn.
serveEncoderWorker();
