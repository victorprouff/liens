import { parseSocialsData, getFilledNetworks } from "@/lib/socials";

interface Props {
  metadata: unknown;
}

export function SocialsBlock({ metadata }: Props) {
  const data = parseSocialsData(metadata);
  const networks = getFilledNetworks(data);

  if (networks.length === 0) return null;

  return (
    <div className="flex flex-wrap justify-center gap-3">
      {networks.map((n) => (
        <a
          key={n.id}
          href={data[n.id]}
          target="_blank"
          rel="noopener noreferrer"
          title={n.name}
          className="w-11 h-11 rounded-full flex items-center justify-center transition-transform hover:scale-110 hover:shadow-md"
          style={{ backgroundColor: n.color }}
        >
          <svg
            width={20}
            height={20}
            viewBox="0 0 24 24"
            fill={n.lightIcon ? "#000000" : "#ffffff"}
            aria-label={n.name}
          >
            <path d={n.icon} />
          </svg>
        </a>
      ))}
    </div>
  );
}
