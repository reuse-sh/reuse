import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { createElement } from "react";
import { iconData } from "../components/icons";
import { MARK } from "../components/shell/logo";

const size = { width: 1200, height: 630 };
const fonts = join(process.cwd(), "node_modules/geist/dist/fonts/geist-sans");

// The image renderer reads no stylesheet and no `rgb(0 0 0 / 8%)` colors.
const background = "#fcfcfc";
const foreground = "#111";
const mutedForeground = "#5b5b5b";

/** The picture a shared link shows, drawn at build time. */
export async function previewImage({
  title,
  text,
  icon,
}: {
  title: string;
  text: string;
  icon?: keyof typeof iconData;
}) {
  const [regular, semibold] = await Promise.all(
    ["Geist-Regular.ttf", "Geist-SemiBold.ttf"].map((file) =>
      readFile(join(fonts, file)),
    ),
  );
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 80,
        background,
        color: foreground,
        fontFamily: "Geist",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <svg width="64" height="64" viewBox="0 0 100 100" aria-hidden="true">
          <path fill={foreground} fillRule="evenodd" d={MARK} />
        </svg>
        <span style={{ fontSize: 32, color: mutedForeground }}>reuse.sh</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        {icon ? (
          <div
            style={{
              width: 96,
              height: 96,
              marginBottom: 36,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 24,
              background: "#fff",
              border: "2px solid rgba(0, 0, 0, 0.08)",
              boxShadow: "0 4px 12px rgba(0, 0, 0, 0.06)",
            }}
          >
            <svg
              width="48"
              height="48"
              viewBox="0 0 24 24"
              fill="none"
              color={foreground}
              strokeWidth="1.6"
              aria-hidden="true"
            >
              {iconData[icon].map(([tag, { key, ...attributes }]) =>
                createElement(tag, { ...attributes, key, strokeWidth: 1.6 }),
              )}
            </svg>
          </div>
        ) : null}
        <span
          style={{
            maxWidth: 940,
            fontSize: 84,
            fontWeight: 600,
            lineHeight: 1.05,
            letterSpacing: "-0.04em",
            textWrap: "balance",
          }}
        >
          {title}
        </span>
        <span
          style={{
            marginTop: 24,
            maxWidth: 940,
            fontSize: 36,
            lineHeight: 1.4,
            color: mutedForeground,
          }}
        >
          {text}
        </span>
      </div>
    </div>,
    {
      ...size,
      fonts: [
        { name: "Geist", data: regular, weight: 400 },
        { name: "Geist", data: semibold, weight: 600 },
      ],
    },
  );
}
