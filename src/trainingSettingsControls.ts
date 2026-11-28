export interface TrainingSettings {
  networkCount: number;
  maxShots: number;
  eliteCount: number;
  mutationChance: number;
}

export function bindTrainingSettings(
  initialSettings: TrainingSettings,
  onChange: (settings: TrainingSettings) => void
): void {
  const networkSlider = document.querySelector<HTMLInputElement>("#networks");
  const maxShotsSlider = document.querySelector<HTMLInputElement>("#maxShots");
  const eliteCountSlider = document.querySelector<HTMLInputElement>("#eliteCount");
  const mutationChanceSlider = document.querySelector<HTMLInputElement>("#mutationChance");
  const networkValue = document.querySelector<HTMLOutputElement>("#networksValue");
  const maxShotsValue = document.querySelector<HTMLOutputElement>("#maxShotsValue");
  const eliteCountValue = document.querySelector<HTMLOutputElement>("#eliteCountValue");
  const mutationChanceValue = document.querySelector<HTMLOutputElement>("#mutationChanceValue");

  if (
    !networkSlider || !maxShotsSlider || !eliteCountSlider || !mutationChanceSlider ||
    !networkValue || !maxShotsValue || !eliteCountValue || !mutationChanceValue
  ) {
    throw new Error("Training settings controls are missing from the page.");
  }

  networkSlider.value = String(initialSettings.networkCount);
  maxShotsSlider.value = String(initialSettings.maxShots);
  eliteCountSlider.value = String(initialSettings.eliteCount);
  mutationChanceSlider.value = String(initialSettings.mutationChance);

  const updateValues = () => {
    eliteCountSlider.max = String(Math.min(20, Number(networkSlider.value)));
    if (Number(eliteCountSlider.value) > Number(eliteCountSlider.max)) {
      eliteCountSlider.value = eliteCountSlider.max;
    }

    networkValue.value = networkSlider.value;
    maxShotsValue.value = maxShotsSlider.value;
    eliteCountValue.value = eliteCountSlider.value;
    mutationChanceValue.value = `${Math.round(Number(mutationChanceSlider.value) * 100)}%`;
  };

  const applySettings = () => {
    updateValues();
    onChange({
      networkCount: Number(networkSlider.value),
      maxShots: Number(maxShotsSlider.value),
      eliteCount: Number(eliteCountSlider.value),
      mutationChance: Number(mutationChanceSlider.value)
    });
  };

  [networkSlider, maxShotsSlider, eliteCountSlider, mutationChanceSlider].forEach(slider => {
    slider.addEventListener("input", updateValues);
    slider.addEventListener("change", applySettings);
  });
  updateValues();
}
