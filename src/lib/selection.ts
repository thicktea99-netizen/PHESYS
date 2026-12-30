// The project/site filter shared by the Dashboard and the top bar.
export const readSelection = () => ({
  project: localStorage.getItem('selectedProject') || 'All',
  site: localStorage.getItem('selectedSite') || 'All',
});

export function saveSelection(project: string, site: string) {
  localStorage.setItem('selectedProject', project);
  localStorage.setItem('selectedSite', site);
  window.dispatchEvent(new Event('siteChanged')); // tells the top bar to refresh
}
