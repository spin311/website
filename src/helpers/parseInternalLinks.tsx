import React from "react";
import { Link as RouterLink } from "react-router-dom";
import parse, { domToReact, type DOMNode } from "html-react-parser";

type TagNode = {
  name: string;
  attribs: Record<string, string>;
  children: DOMNode[];
};

// Duck-typed: `instanceof Element` fails (in the browser build and on the
// server) because node_modules holds two copies of domhandler, so the parser's
// nodes are not instances of the Element class this module can import.
function isTag(node: DOMNode): node is DOMNode & TagNode {
  return "name" in node && "attribs" in node;
}

/**
 * Renders translation HTML, turning its site-internal links (`href` starting
 * with "/") into react-router links so they navigate without a page reload.
 */
export function parseWithInternalLinks(html: string) {
  return parse(html || "", {
    replace: (node: DOMNode) => {
      if (!isTag(node) || node.name !== "a") {
        return undefined;
      }
      const href = node.attribs.href ?? "";
      if (!href.startsWith("/") || href.startsWith("//")) {
        return undefined;
      }
      return <RouterLink to={href}>{domToReact(node.children)}</RouterLink>;
    },
  });
}
