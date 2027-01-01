import { StudioAttention } from "@shikanime-studio/design";
import { useAttention, useTroubles } from "../../attention/use-attention";
import { useConnection } from "../../attention/use-connection";

/** The warning sign of every app, with what can go wrong in all of them. */
export function Attention() {
  const reason = useConnection();
  useAttention(reason && { id: "connection", ...reason });
  return <StudioAttention troubles={useTroubles()} />;
}
