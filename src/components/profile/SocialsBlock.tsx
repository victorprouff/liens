import { parseSocialsData, getFilledNetworks } from "@/lib/socials";
import type { Theme } from "@/lib/themes";

interface Props {
  metadata: unknown;
  theme?: Theme;
}

export function SocialsBlock({ metadata, theme }: Props) {
  const data = parseSocialsData(metadata);
  const networks = getFilledNetworks(data);
  const mono = (metadata as { monochrome?: boolean } | null)?.monochrome ?? false;

  if (networks.length === 0) return null;

  return (
    <div className="flex flex-wrap justify-center gap-3">
      {networks.map((n) => (
        <a
          key={n.id}
          href={data[n.id]}
          target="_blank"
          rel="noopener noreferrer nofollow ugc"
          title={n.name}
          className={
            mono
              ? "w-9 h-9 flex items-center justify-center opacity-60 hover:opacity-100 transition-opacity"
              : "w-11 h-11 rounded-full flex items-center justify-center transition-transform hover:scale-110 hover:shadow-md"
          }
          style={mono ? undefined : { backgroundColor: n.color }}
        >
          <svg
            width={mono ? 22 : 20}
            height={mono ? 22 : 20}
            viewBox="0 0 24 24"
            fill={mono ? "currentColor" : (n.lightIcon ? "#000000" : "#ffffff")}
            className={mono ? (theme?.text ?? "text-gray-700") : undefined}
            aria-label={n.name}
          >
            <path d={n.icon} />
          </svg>
        </a>
      ))}
    </div>
  );
}
