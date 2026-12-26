import { defineConfig } from "@riebeckite/core";
import { permalink } from "@riebeckite/plugin-permalink";
import { obsidianMarkdown } from "@riebeckite/plugin-obsidian-markdown";
import { colorMode } from "@riebeckite/plugin-color-mode";
import { toc } from "@riebeckite/plugin-toc";
import { codeEnhance } from "@riebeckite/plugin-code-enhance";
import { search } from "@riebeckite/plugin-search";
import { breadcrumbs } from "@riebeckite/plugin-breadcrumbs";
import { navigation } from "@riebeckite/plugin-navigation";
import { seo } from "@riebeckite/plugin-seo";
import { ogImage } from "@riebeckite/plugin-og-image";
import { properties } from "@riebeckite/plugin-properties";
import { share } from "@riebeckite/plugin-share";
import { recentPosts } from "@riebeckite/plugin-recent-posts";
import { series } from "@riebeckite/plugin-series";
import { taxonomy } from "@riebeckite/plugin-taxonomy";
import { folderPages } from "@riebeckite/plugin-folder-pages";
import { rerurateTheme } from "@riebeckite/theme-rerurate";

export default defineConfig({
  site: {
    title: "Rerurate Didital Garden Explore",
    description: "",
    baseUrl: "https://rerurate.com",
    defaultOgImage: "/og-image.png",
    locale: "ja-JP",
  },
  content: {
    directory: "content",
    exclude: [
      "private",
      "templates",
      ".obsidian",
      "Config/FileClass",
      "Config/Templates",
      "Config/unTemplates",
      "Config/Widgets",
      ".trash",
      "Obsidian-Mynote-Publish",
    ],
  },
  spa: true,
  theme: rerurateTheme(),
  plugins: [
    permalink({
      id: { strategy: "hash", length: 12 },
      resolvePath: ({ content, id }) => (content.slug === "index" ? "/" : `/${id}`),
    }),
    obsidianMarkdown(),
    colorMode(),
    toc(),
    codeEnhance({ lineNumbers: true, copyButton: true, filename: true, lineHighlight: true, diffHighlight: true }),
    search(),
    breadcrumbs(),
    navigation({ items: [{ label: "Posts", href: "/posts" }, { label: "Tags", href: "/tags" }, { label: "Series", href: "/series" }] }),
    seo({ sitemap: true, robots: true, feed: { rss: true, atom: true, json: true } }),
    ogImage({ preset: "editorial" }),
    properties({ include: ["created", "modified", "tags", "status"], fields: { created: { type: "date", format: "yyyy-MM-dd" }, modified: { type: "date", format: "yyyy-MM-dd" }, tags: { type: "tags", variant: "chips" }, status: { type: "badge", variants: { active: "success", draft: "warning", archived: "danger" } } } }),
    share(),
    recentPosts(),
    series({ key: "series", orderKey: "series_order", titleKey: "series_title", positionLabel: false }),
    taxonomy({ tags: true, folders: true, related: true, feeds: { rss: true, atom: true, json: true } }),
    folderPages(),
  ],
});
