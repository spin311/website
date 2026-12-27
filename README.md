# Portfolio of Svit Spindler

[Live Site](https://svitspindler.com)

Welcome to the GitHub repository for **Svit Spindler's portfolio**. This project showcases my expertise and projects in web development, with a focus on full-stack and frontend development using React and other modern technologies.

## Table of Contents

- [About](#about)
- [Technologies](#technologies)
- [Setup](#setup)
- [Usage](#usage)
- [Project Structure](#project-structure)
- [Features](#features)
- [License](#license)
- [Contact](#contact)

## About

This portfolio is designed to highlight my experience as a web developer, including my skills, projects, and professional background. It features sections dedicated to my work experience, notable projects, and contact information.

## Technologies

The following technologies were used in building this portfolio:

- **TypeScript**
- **React**
- **Vite**
- **Go** (API in `websiteApi/`)
- **npm**
## Setup

To run this project locally, follow these steps:

1. Clone the repository:
    ```sh
    git clone https://github.com/spin311/website.git
    ```
2. Navigate to the project directory:
    ```sh
    cd website
    ```
3. Install the dependencies:
    ```sh
    npm ci
    ```
4. Start the development server:
    ```sh
    npm run dev
    ```

## Usage

Once the development server is running, you can view the portfolio in your browser at `http://localhost:5173` (the URL Vite prints on startup).

## Project Structure

- `src/components`: Contains the React components used in the project.
- `src/context`: Contains the context providers for theme and language.
- `public`: Contains static files such as the favicon and manifest.
- `public/llms.txt`: Summary of the site for AI agents; update it when experience or projects change.
- `scripts/optimize-image.sh`: Exports a new image to WebP at its display size and at 2x, e.g. `scripts/optimize-image.sh ~/logo.png myproject 150 150`, then reference it with `retinaImage("myproject", 150, 150)`.

## Features
- **Projects**: Fetches and displays GitHub projects and their stats using the GitHub API.
- **Languages**: Every page is in 13 languages, each at its own URL, e.g. `/pl/contact` (`src/seo/localizedPages.json`). `/uninstall` has one URL and follows `?lang=` or the browser. The texts are in `src/assets/translations`. `npm run check-translations` fails when a language misses a key, so a new English text needs all of them.
- **Free games list**: `scripts/free-games/fetch.mjs` reads the stores before every build. `netlify/functions/rebuild-free-games.mjs` asks for a build when the list is out of date; it needs a Netlify build hook in the `FREE_GAMES_BUILD_HOOK` environment variable.
- **Dark Mode**: Toggle between light and dark themes.
- **Project Sorting**: Sort projects by stars, name, or date.
- **Responsive Design**: Optimized for both desktop and mobile devices.
- **Contact Form**: Send an email directly from the portfolio.

## Checks

```sh
npm test       # unit tests (Vitest)
npm run lint   # ESLint
npm run build  # production build into build/
```

## License

This project is licensed under the MIT License. See the `LICENSE` file for more details.

## Contact

For any inquiries, please contact me at [svit.spindler@gmail.com](mailto:svit.spindler@gmail.com).

---

Thank you for visiting my portfolio!