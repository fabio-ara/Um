export function renderUiIcon(iconName, className = "ui-icon") {
  const classes = `${className}`.trim();

  const toolPaths = {
    filters: '<path d="M2 4h4m3 0h5M2 12h6m3 0h3"/><circle cx="7" cy="4" r="2"/><circle cx="10" cy="12" r="2"/>',
    help: '<circle cx="8" cy="8" r="6.5"/><path d="M6 5a2 2 0 1 1 3 2c-1 .6-1 1-1 2M8 12h.01"/>',
    link: '<path d="m6 10 4-4M6 5l2-2a3 3 0 0 1 4 4l-2 2M10 11l-2 2a3 3 0 0 1-4-4l2-2"/>',
    history: '<path d="M2 7a6 6 0 1 1 1 5M2 2v5h5M8 4v4l3 2"/>',
    more: '<circle cx="3" cy="8" r=".8"/><circle cx="8" cy="8" r=".8"/><circle cx="13" cy="8" r=".8"/>',
    'clipboard-list': '<rect x="3" y="2.5" width="10" height="12" rx="1.5"/><rect x="6" y="1" width="4" height="3" rx="1"/><path d="M6 7h4M6 10h4M6 13h3"/>',
    landmark: '<path d="m1 6 7-4 7 4H1zm1 8h12M4 8v4M8 8v4M12 8v4"/>',
    list: '<path d="M5 3h9M5 8h9M5 13h9M2 3h.1M2 8h.1M2 13h.1"/>',
    plus: '<path d="M8 2v12M2 8h12"/>',
    close: '<path d="M3 3l10 10M13 3L3 13"/>',
    bookmark: '<path d="M4 2h8v12l-4-3-4 3z"/>',
    'book-open': '<path d="M8 4C6 2 3 2 1 3v10c2-1 5-1 7 1 2-2 5-2 7-1V3c-2-1-5-1-7 1v10"/>',
    'book-text': '<path d="M4 2h9v12H4a2 2 0 0 1 0-4h9M2 12V4a2 2 0 0 1 2-2M6 5h4M6 7h4"/>',
  };
  if (Object.hasOwn(toolPaths, iconName)) {
    return `<svg class="${classes}" viewBox="0 0 16 16" aria-hidden="true" focusable="false"` +
      ' fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round">' +
      toolPaths[iconName] + '</svg>';
  }

  if (iconName === "account") {
    return (
      '<svg class="' + classes + '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<circle cx="8" cy="5.2" r="2.5" fill="none" stroke="currentColor" stroke-width="1.25"></circle>' +
      '<path d="M3.1 13.4c.5-2.5 2.2-3.8 4.9-3.8s4.4 1.3 4.9 3.8" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"></path>' +
      "</svg>"
    );
  }

  if (iconName === "home") {
    return (
      '<svg class="' + classes + '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<path d="M2.2 7.1 8 2.3l5.8 4.8v6.2H9.9V9.5H6.1v3.8H2.2z" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"></path>' +
      "</svg>"
    );
  }

  if (iconName === "edit") {
    return (
      '<svg class="' +
      classes +
      '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<path d="M11.9 1.6a1.4 1.4 0 0 1 2 0l.5.5a1.4 1.4 0 0 1 0 2L6 12.5l-3 .7.7-3z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"></path>' +
      '<path d="M9.8 3.7l2.5 2.5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"></path>' +
      "</svg>"
    );
  }

  if (iconName === "preview") {
    return (
      '<svg class="' +
      classes +
      '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<path d="M1.3 8s2.4-4 6.7-4 6.7 4 6.7 4-2.4 4-6.7 4-6.7-4-6.7-4z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"></path>' +
      '<circle cx="8" cy="8" r="2.1" fill="none" stroke="currentColor" stroke-width="1.3"></circle>' +
      "</svg>"
    );
  }

  if (iconName === "tags") {
    return (
      '<svg class="' +
      classes +
      '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<path d="M8.2 2.2H3.5v4.7l5.4 5.4a1.2 1.2 0 0 0 1.7 0l2.7-2.7a1.2 1.2 0 0 0 0-1.7z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"></path>' +
      '<circle cx="5.5" cy="5.2" r="0.9" fill="currentColor"></circle>' +
      "</svg>"
    );
  }

  if (iconName === "graph") {
    return (
      '<svg class="' +
      classes +
      '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<circle cx="3.3" cy="8.2" r="1.5" fill="currentColor"></circle>' +
      '<circle cx="8" cy="3.4" r="1.5" fill="currentColor"></circle>' +
      '<circle cx="12.7" cy="8.2" r="1.5" fill="currentColor"></circle>' +
      '<circle cx="8" cy="12.6" r="1.5" fill="currentColor"></circle>' +
      '<path d="M4.4 7.1l2.5-2.6M9.1 4.5l2.5 2.6M4.5 9.2l2.3 2.2M9.2 11.4l2.3-2.2M4.8 8.2h6.4" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"></path>' +
      "</svg>"
    );
  }

  if (iconName === "save") {
    return (
      '<svg class="' +
      classes +
      '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<path d="M3.2 2.8h8l1.6 1.6v8.8H3.2z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"></path>' +
      '<path d="M5 2.8v3.2h5V2.8" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"></path>' +
      '<rect x="5.1" y="9" width="5.8" height="2.8" rx="0.6" fill="none" stroke="currentColor" stroke-width="1.1"></rect>' +
      "</svg>"
    );
  }

  if (iconName === "trash") {
    return (
      '<svg class="' +
      classes +
      '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<path d="M4.3 4.6h7.4l-.6 8a1 1 0 0 1-1 .9H6a1 1 0 0 1-1-.9z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"></path>' +
      '<path d="M3.6 4.6h8.8M6.1 4.6V3.4a.7.7 0 0 1 .7-.7h2.4a.7.7 0 0 1 .7.7v1.2M6.6 7.1v4M9.4 7.1v4" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"></path>' +
      "</svg>"
    );
  }

  if (iconName === "reset") {
    return (
      '<svg class="' + classes + '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<path d="M4.2 4.6A5.2 5.2 0 1 1 3 9.4" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"></path>' +
      '<path d="M1.9 4.6h2.8v2.8" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"></path>' +
      "</svg>"
    );
  }

  if (iconName === "title") {
    return (
      '<svg class="' +
      classes +
      '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<path d="M3 4.1h10M3 8h7.2M3 11.9h10" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"></path>' +
      "</svg>"
    );
  }

  if (iconName === "sign-in") {
    return (
      '<svg class="' + classes + '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<path d="M6.2 3H3.5v10h2.7M8.2 5.1L11.1 8l-2.9 2.9M5.1 8h6" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"></path>' +
      "</svg>"
    );
  }

  if (iconName === "sign-out") {
    return (
      '<svg class="' + classes + '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<path d="M9.8 3h2.7v10H9.8M7.8 5.1L4.9 8l2.9 2.9M10.9 8h-6" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"></path>' +
      "</svg>"
    );
  }

  if (iconName === "account-add") {
    return (
      '<svg class="' + classes + '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<circle cx="6.1" cy="5.2" r="2.3" fill="none" stroke="currentColor" stroke-width="1.2"></circle>' +
      '<path d="M2.5 12.8c.3-2.2 1.5-3.5 3.6-3.5s3.4 1.3 3.6 3.5M12.2 6.5v4M10.2 8.5h4" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"></path>' +
      "</svg>"
    );
  }

  if (iconName === "key") {
    return (
      '<svg class="' + classes + '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<circle cx="5.3" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="1.2"></circle>' +
      '<path d="M8.3 8h5.2M11.2 8v2M13.3 8v1.4" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"></path>' +
      "</svg>"
    );
  }

  if (iconName === "copy") {
    return (
      '<svg class="' + classes + '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<rect x="5.2" y="4.8" width="7.7" height="8" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.2"></rect>' +
      '<path d="M10.8 4.8V3.6a1.2 1.2 0 0 0-1.2-1.2H3.8a1.2 1.2 0 0 0-1.2 1.2v6.1a1.2 1.2 0 0 0 1.2 1.2h1.4" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"></path>' +
      "</svg>"
    );
  }

  if (iconName === "arrow-left") {
    return (
      '<svg class="' + classes + '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<path d="M12.7 8H3.5M7.2 4.3L3.5 8l3.7 3.7" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"></path>' +
      "</svg>"
    );
  }

  if (iconName === "arrow-right") {
    return (
      '<svg class="' + classes + '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<path d="M3.3 8h9.2M8.8 4.3L12.5 8l-3.7 3.7" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"></path>' +
      "</svg>"
    );
  }

  if (iconName === "arrow-up" || iconName === "arrow-down") {
    const path = iconName === "arrow-up" ? "M8 12.5V3.8M4.8 7l3.2-3.2L11.2 7" : "M8 3.5v8.7M4.8 9l3.2 3.2L11.2 9";
    return (
      '<svg class="' +
      classes +
      '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<path d="' + path + '" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"></path>' +
      "</svg>"
    );
  }

  if (iconName === "search") {
    return (
      '<svg class="' +
      classes +
      '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<circle cx="7" cy="7" r="4" fill="none" stroke="currentColor" stroke-width="1.25"></circle>' +
      '<path d="M10 10l3.2 3.2" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"></path>' +
      "</svg>"
    );
  }

  if (iconName === "ready-state") {
    return (
      '<svg class="' +
      classes +
      '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<g transform="translate(0 1)">' +
      '<circle cx="8" cy="8" r="5.2" fill="none" stroke="currentColor" stroke-width="1.15" opacity="0.5"></circle>' +
      '<path d="M5.1 8.1l1.9 1.9 3.8-4.1" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"></path>' +
      "</g>" +
      "</svg>"
    );
  }

  if (iconName === "remove-state") {
    return (
      '<svg class="' +
      classes +
      '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<g transform="translate(0 1)">' +
      '<circle cx="8" cy="8" r="5.2" fill="none" stroke="currentColor" stroke-width="1.15" opacity="0.52"></circle>' +
      '<path d="M5.9 5.9l4.2 4.2M10.1 5.9l-4.2 4.2" fill="none" stroke="currentColor" stroke-width="1.28" stroke-linecap="round"></path>' +
      "</g>" +
      "</svg>"
    );
  }

  if (iconName === "review") {
    return (
      '<svg class="' + classes + '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<path d="M4.2 2.4h7.6v11.2L8 11.2l-3.8 2.4z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"></path>' +
      "</svg>"
    );
  }

  if (iconName === "cloud" || iconName === "cloud-alert") {
    return (
      '<svg class="' + classes + '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<path d="M4.1 12.2h7.6a2.5 2.5 0 0 0 .4-5 4.1 4.1 0 0 0-7.8-1.1 3.1 3.1 0 0 0-.2 6.1z" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"></path>' +
      (iconName === "cloud-alert"
        ? '<path d="M8 6.2v2.1" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"></path>' +
          '<circle cx="8" cy="10.1" r=".7" fill="currentColor"></circle>'
        : "") +
      "</svg>"
    );
  }

  if (iconName === "offline") {
    return (
      '<svg class="' + classes + '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<path d="M4.1 11.9h7.1a2.3 2.3 0 0 0 .5-4.5A4.1 4.1 0 0 0 5 4.7a3 3 0 0 0-.9 5.9" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"></path>' +
      '<path d="M2.4 2.4l11.2 11.2" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"></path>' +
      "</svg>"
    );
  }

  if (iconName === "panel") {
    return (
      '<svg class="' + classes + '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<rect x="2.3" y="2.3" width="4.5" height="4.5" rx=".8" fill="none" stroke="currentColor" stroke-width="1.2"></rect>' +
      '<rect x="9.2" y="2.3" width="4.5" height="4.5" rx=".8" fill="none" stroke="currentColor" stroke-width="1.2"></rect>' +
      '<rect x="2.3" y="9.2" width="4.5" height="4.5" rx=".8" fill="none" stroke="currentColor" stroke-width="1.2"></rect>' +
      '<rect x="9.2" y="9.2" width="4.5" height="4.5" rx=".8" fill="none" stroke="currentColor" stroke-width="1.2"></rect>' +
      "</svg>"
    );
  }

  if (iconName === "theme-system") {
    return (
      '<svg class="' + classes + '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<rect x="2.3" y="3" width="11.4" height="8" rx="1.3" fill="none" stroke="currentColor" stroke-width="1.2"></rect>' +
      '<path d="M6.1 13h3.8M8 11v2" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"></path>' +
      "</svg>"
    );
  }

  if (iconName === "theme-light") {
    return (
      '<svg class="' + classes + '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<circle cx="8" cy="8" r="2.6" fill="none" stroke="currentColor" stroke-width="1.2"></circle>' +
      '<path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"></path>' +
      "</svg>"
    );
  }

  if (iconName === "theme-dark") {
    return (
      '<svg class="' + classes + '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<path d="M11.9 10.8A5.2 5.2 0 0 1 5.2 4.1 5.5 5.5 0 1 0 11.9 10.8z" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round"></path>' +
      "</svg>"
    );
  }

  throw new TypeError(`Ícone de interface desconhecido: ${iconName}`);
}
