import type { Places } from "@shikanime-studio/boites-sdk/contract";
import { Banner } from "@astryxdesign/core/Banner";
import { Text } from "@astryxdesign/core/Text";
import { useWords } from "../../i18n/messages";
import { ChoosePlace } from "./ChoosePlace";
import { ConnectGoogle } from "./ConnectGoogle";
import { DisconnectGoogle } from "./DisconnectGoogle";

/** Where new files go. Null for who has nowhere to put them. */
const goesTo = ({ google, studio, chosen }: Places) => {
  if (chosen === "google") return google === "connected" ? "google" : null;
  return studio === "room" ? "studio" : null;
};

const words = {
  google: "storage.inGoogle",
  studio: "storage.inStudio",
} as const;

/** Says where new files go, with the keys to change it. */
export function PlacesView({ places }: { places: Places }) {
  const t = useWords();
  const { google, studio, chosen } = places;
  const place = goesTo(places);
  const isLinked = google === "connected" || google === "lost";
  return (
    <>
      {google === "lost" ? (
        <Banner status="warning" title={t("storage.lost")} />
      ) : null}
      <Text role="status">{t(place ? words[place] : "storage.nowhere")}</Text>
      <div className="flex flex-wrap gap-2">
        {google === "connected" ? null : <ConnectGoogle google={google} />}
        {chosen === "studio" && google === "connected" ? (
          <ChoosePlace storage="google" />
        ) : null}
        {chosen === "google" && studio === "room" ? (
          <ChoosePlace storage="studio" />
        ) : null}
        {isLinked ? <DisconnectGoogle /> : null}
      </div>
    </>
  );
}
