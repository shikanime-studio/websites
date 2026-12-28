import type { Page } from "@playwright/test";

/**
 * A stand-in for Google Maps, which needs a key. It draws nothing, takes taps,
 * and says where its pin is in `data-pin`. A tap moves by a hundredth of a
 * degree for each pixel from the middle.
 */
const script = `
(() => {
  class Map {
    constructor(host, { center, zoom }) {
      this.center = center;
      this.zoom = zoom;
      const pins = new Set();
      const show = () => {
        host.dataset.pin = [...pins].map(({ lat, lng }) => lat + "," + lng).join(" ");
      };
      this.data = {
        setStyle() {},
        forEach: (each) => [...pins].forEach(each),
        remove: (pin) => { pins.delete(pin); show(); },
        add: ({ geometry }) => { pins.add(geometry); show(); },
      };
      host.addEventListener("click", ({ offsetX, offsetY }) => {
        const point = {
          lat: this.center.lat - (offsetY - host.clientHeight / 2) / 100,
          lng: this.center.lng + (offsetX - host.clientWidth / 2) / 100,
        };
        this.tapped?.({ latLng: { toJSON: () => point } });
      });
      show();
    }
    addListener(name, listener) { if (name === "click") this.tapped = listener; }
    getZoom() { return this.zoom; }
    setZoom(zoom) { this.zoom = zoom; }
    panTo(point) { this.center = point; }
  }
  google.maps.importLibrary = async () => ({ Map });
  google.maps.__ib__();
})();
`;

/** Answers for Google, and counts how often it was asked. */
export async function standInForMaps(page: Page) {
  const asked: string[] = [];
  await page.route("https://maps.googleapis.com/**", (route) => {
    asked.push(route.request().url());
    return route.fulfill({ contentType: "text/javascript", body: script });
  });
  return asked;
}
