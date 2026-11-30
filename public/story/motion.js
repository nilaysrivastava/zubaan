/* The scroll story is for wide screens that allow motion; phones and reduced-motion visitors get the plain, fully visible page. */
if (matchMedia("(min-width: 861px)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches)
  document.documentElement.classList.add("motion");
