 export const transcribeToLingQ = async (formData, selectedLang = "pt" ) => {
  const res = await fetch(
    `http://localhost:3000/transcribe/lingq?lang=${encodeURIComponent(selectedLang)}`, {
    method: "POST",
    body: formData,
  });

  if(!res.ok) {
    const text = await res.text();
    throw new Error(text || `Request failed: ${res.status}`);
  }

  return await res.json();
};