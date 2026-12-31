{
  fetchurl,
  lib,
  linkFarm,
}:

# The models that find people in photos, which a page would get from Google
# through Fade. `packages/people` has the address and the hash of each.

let
  after = mark: text: lib.tail (lib.splitString mark text);
  quoted = text: lib.head (lib.splitString "\"" text);
  models = map (text: {
    sha256 = quoted (lib.head (after "sha256: \"" text));
    url = quoted text;
  }) (after "source:\n    \"" (lib.readFile ../../packages/people/src/model.ts));
  from = "https://storage.googleapis.com/";
in
linkFarm "people-models" (
  map (model: {
    name = lib.removePrefix from model.url;
    path = fetchurl model;
  }) models
)
