import type { Page } from "@playwright/test";

/**
 * A stand-in for Google Maps, which needs a key. It draws nothing, takes taps,
 * and says where its pins are in `data-pin`, with the letter on each that has
 * one. A tap moves by a hundredth of a degree for each pixel from the middle.
 */
const script = `
(() => {
  class Map {
    constructor(host, { center, zoom }) {
      this.center = center;
      this.zoom = zoom;
      const pins = new Set();
      const show = () => {
        host.dataset.pin = [...pins]
          .map(({ at, about }) => (about.initial ?? "") + at.lat + "," + at.lng)
          .join(" ");
      };
      const pinOf = ({ id, geometry, properties = {} }) => {
        const pin = {
          at: geometry,
          about: { ...properties },
          getId: () => id,
          getProperty: (name) => pin.about[name],
          setGeometry: (at) => { pin.at = at; show(); },
          setProperty: (name, value) => { pin.about[name] = value; show(); },
        };
        return pin;
      };
      this.data = {
        // As Google does, it asks for the style of each pin.
        setStyle: (style) => { this.style = style; },
        forEach: (each) => [...pins].forEach(each),
        getFeatureById: (id) => [...pins].find((pin) => pin.getId() === id),
        remove: (pin) => { pins.delete(pin); show(); },
        add: (made) => {
          const pin = pinOf(made);
          if (typeof this.style === "function") this.style(pin);
          pins.add(pin);
          show();
        },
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
    setCenter(point) { this.center = point; }
    setOptions() {}
    fitBounds() {}
  }
  const importLibrary = async () => ({ Map });
  window.google = { maps: { SymbolPath: { CIRCLE: 0 }, importLibrary } };
  window[new URL(document.currentScript.src).searchParams.get("callback")]();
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
