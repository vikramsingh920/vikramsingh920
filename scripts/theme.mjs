// Colours and helpers shared by every card.
export const theme = {
  bg: '#1a1b27', line: '#2f3247', title: '#70a5fd', accent: '#bf91f3', text: '#38bdae', body: '#a9b1d6',
};

export const escape = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const card = (width, height, label, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escape(label)}">
<style>text{font-family:'Segoe UI',-apple-system,BlinkMacSystemFont,Ubuntu,Helvetica,Arial,sans-serif;font-size:13px;fill:${theme.text}}.title{font-size:20px;fill:${theme.title}}.big{font-size:28px;font-weight:700;fill:${theme.title}}.body{fill:${theme.body}}.small{font-size:11px}</style>
<rect width="${width}" height="${height}" rx="6" fill="${theme.bg}"/>
${body}
</svg>
`;
