# Third-party notices

The MIT license at the repository root covers the author's original application code, not third-party components or artwork.

## Media tools (separate executable processes)

- FFmpeg / ffprobe: https://ffmpeg.org/ ; licensing: https://ffmpeg.org/legal.html
- Windows builds: https://www.gyan.dev/ffmpeg/builds/
- Development machine reference: Gyan essentials build 2026-06-15-git-44d082edc8, configured with --enable-gpl --enable-version3 and identified as GPL v3. Source reference: https://github.com/FFmpeg/FFmpeg/commit/44d082edc8
- Gifsicle: copyright Eddie Kohler and contributors; https://www.lcdf.org/gifsicle/ ; https://github.com/kohler/gifsicle . Local version 1.95. GPL terms apply; verify exact binary provenance before redistribution.

These executable files are excluded from Git. For local use, obtain them from their upstream distributions. Do not publish bundled installers until exact corresponding source (including applicable libraries, patches and build scripts), license copies, notices and other distribution requirements are verified and made available as required. A link to FFmpeg upstream alone is not a complete compliance plan.

## UI and runtime

React, Electron, Vite, Radix UI, Tailwind CSS, shadcn/ui, Lucide, Zustand, Framer Motion and other npm dependencies retain their own licenses. See package-lock.json, the installed package LICENSE files and Electron's distribution notices. For binary distributions retain applicable notices. shadcn/ui: https://github.com/shadcn-ui/ui (MIT).

## Fonts

Manrope, Space Grotesk and ZCOOL KuaiLe are distributed via Fontsource, under the SIL Open Font License. The corresponding installed package license texts are in third-party/licenses/. No remote font requests are required.

## Historical development tooling

Earlier Git commits included UI UX Pro Max (https://github.com/nextlevelbuilder/ui-ux-pro-max-skill), a third-party development skill, now removed from tracked project files. The upstream MIT notice is preserved in third-party/licenses/ui-ux-pro-max-MIT.txt. The local tool is not part of the application.
