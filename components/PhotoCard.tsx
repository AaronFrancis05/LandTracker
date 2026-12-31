import { Photo, type PhotoName } from "@/components/Photo";
import { LinkCard } from "@/components/ui";

/** A way to start something, with a small picture. */
export const PhotoCard = ({ photo, ...card }: { photo: PhotoName; label: string; detail: string; onPress(): void }) => <LinkCard {...card} picture={<Photo name={photo} width={60} height={60} />} />;
