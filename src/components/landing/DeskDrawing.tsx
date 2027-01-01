import { getImageProps } from "next/image";

const ALT =
  "Pencil drawing: a person at a desk at dawn with a laptop, coffee and a printed CV, looking out over a skyline of London, Toronto and Dubai.";

/** One drawing for wide screens (scene on the right) and one for phones (scene at the bottom). */
export function DeskDrawing({ className }: { className: string }) {
  const common = { alt: ALT, sizes: "100vw", quality: 75 };
  const {
    props: { srcSet: wide },
  } = getImageProps({ ...common, src: "/images/hero-desk-dawn.png", width: 1312, height: 816 });
  const {
    props: { srcSet: tall, ...rest },
  } = getImageProps({ ...common, src: "/images/hero-desk-dawn-mobile.png", width: 720, height: 1456 });

  return (
    <picture>
      <source media="(min-width: 1024px)" srcSet={wide} />
      <img {...rest} srcSet={tall} alt={ALT} loading="eager" fetchPriority="high" className={className} />
    </picture>
  );
}
