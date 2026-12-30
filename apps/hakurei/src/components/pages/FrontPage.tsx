import { Cards } from "../cards/Cards";
import { Closing } from "../closing/Closing";
import { Duel } from "../duel/Duel";
import { Gate } from "../gate/Gate";
import { Land } from "../land/Land";
import { Beam } from "../navigation/Beam";
import { Story } from "../story/Story";
import { Terms } from "../terms/Terms";

export function FrontPage() {
  return (
    <>
      <Beam />
      <main>
        <Gate />
        <Cards />
        <Duel />
        <div className="paper">
          <Land />
          <Story />
        </div>
        <Terms />
      </main>
      <Closing />
    </>
  );
}
