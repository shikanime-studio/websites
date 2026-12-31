import { StudioPicture, StudioPictureLoading } from "@shikanime-studio/design";
import banner from "../../assets/studio-banner-2018.png";

export default function Example() {
  return (
    <div className="flex flex-col gap-6">
      <StudioPicture
        alt="The studio's banner"
        height={60}
        src={banner}
        width={468}
      />
      <div className="h-24 w-36 border border-border">
        <StudioPictureLoading />
      </div>
      <StudioPicture
        alt="A picture that is gone"
        height={96}
        src="data:image/png,gone"
        width={144}
      />
    </div>
  );
}
