const views = {
  inbox: ['story-inbox', 'A story list beside a full Hacker News discussion', 'Choose HN settings → Story layout → Story inbox to open discussions beside the story list.'],
  hover: ['comment-preview', 'The hover reader showing top threads and nested replies', 'In Classic view, hover over a comment count and pick a thread to read its replies.'],
  profiles: ['profiles', 'Profile controls for saving, importing and exporting a reading setup', 'Choose HN settings → Profiles to save a layout and share it as a JSON file.'],
};
const buttons = document.querySelectorAll('[data-view]');
const preview = document.querySelector('#preview');
for (const button of buttons) {
  button.addEventListener('click', () => {
    const [file, alt, caption] = views[button.dataset.view];
    preview.src = 'screenshots/' + file + '.png';
    preview.alt = alt;
    document.querySelector('#caption').textContent = caption;
    for (const item of buttons) item.setAttribute('aria-pressed', String(item === button));
  });
}
