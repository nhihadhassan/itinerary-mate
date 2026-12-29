// Run only on the original Itinerary Mate origin. Reads four known keys. Never uploads.
(() => {
  const keys = [
    "itinerary-mate-v2",
    "september-japan-planner-v1",
    "itinerary-mate-checklists-v1",
    "itinerary-mate-portugal-mode-v1",
  ];
  const values = Object.fromEntries(
    keys.map((key) => [key, localStorage.getItem(key)]),
  );
  if (!values[keys[0]] && !values[keys[1]])
    throw Error("No saved trips on this origin");
  const url = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify({
          ...values,
          origin: location.origin,
          exportedAt: new Date().toISOString(),
        }),
      ],
      { type: "application/json" },
    ),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "private-itinerary-export.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
})();
