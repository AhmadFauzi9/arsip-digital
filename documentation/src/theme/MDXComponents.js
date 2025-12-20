import React from "react";
// Import komponen original dari theme docusaurus
import MDXComponents from "@theme-original/MDXComponents";
// Sesuaikan path import dengan lokasi file di gambar Anda
import { Highlight } from "@site/src/components/HomepageFeatures/highlight.mdx";

export default {
  ...MDXComponents,
  Highlight,
};
