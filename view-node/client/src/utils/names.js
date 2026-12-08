// Builds a display name from { first_name, middle_name, last_name, suffix }.
//
// formatName(p)          -> "Juan Dela Cruz"         (navbar, short)
// formatName(p, "full")  -> "Juan Santos Dela Cruz"  (with middle name)
// formatName(p, "list")  -> "Dela Cruz, Juan S."     (class lists; suffix goes last: "Mendoza, Carlos G. Jr.")
export function formatName(p, style = "short") {
  if (!p) return "";
  const suffix = p.suffix ? ` ${p.suffix}` : "";
  if (style === "full") {
    return [p.first_name, p.middle_name, p.last_name].filter(Boolean).join(" ") + suffix;
  }
  if (style === "list") {
    const middleInitial = p.middle_name ? ` ${p.middle_name[0]}.` : "";
    return `${p.last_name}, ${p.first_name}${middleInitial}${suffix}`;
  }
  return `${p.first_name} ${p.last_name}${suffix}`;
}

// For sorting class lists by last name, then first name
export function compareByLastName(a, b) {
  return a.last_name.localeCompare(b.last_name) || a.first_name.localeCompare(b.first_name);
}
