import { serveReaderWorker } from "@shikanime-studio/images/reader";

// Dozens of thumbnails at once would keep the photo on screen from being drawn.
serveReaderWorker();
