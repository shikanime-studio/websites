import { StudioFact, StudioFacts } from "@shikanime-studio/design";

export default function Example() {
  return (
    <StudioFacts>
      <StudioFact label="When">Saturday 14 March, 10:00</StudioFact>
      <StudioFact label="Where">Parc de Sceaux</StudioFact>
      <StudioFact light="on" name="Marisa">
        Calendar read
      </StudioFact>
      <StudioFact light="off" name="Alice">
        Invited
      </StudioFact>
    </StudioFacts>
  );
}
