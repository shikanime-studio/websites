import { testSharedSettings } from "@shikanime-studio/config/settings-page";

// It has no line under the header, which would take room from the photo.
testSharedSettings("/projects", {
  wayOut: (page) =>
    page.getByRole("banner").getByRole("link", { name: "Fade", exact: true }),
});
