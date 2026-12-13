/**
 * Background photos for the home page, with the credits their licences ask
 * for. All come from Wikimedia Commons under free licences that allow use on
 * a website when the photographer, licence and source are credited.
 *
 * To swap a photo: put a ~1600 px wide JPEG in public/backgrounds/, then
 * update its entry here with the details from its Commons page.
 */

export type BackgroundPhoto = {
  /** Path under public/ */
  src: string;
  width: number;
  height: number;
  /** Short description for screen readers and the credits */
  alt: string;
  author: string;
  licence: string;
  licenceUrl: string;
  /** The photo's page on Wikimedia Commons */
  sourceUrl: string;
};

export const BACKGROUND_PHOTOS: BackgroundPhoto[] = [
  {
    src: "/backgrounds/kerala-houseboats.jpg",
    width: 1600,
    height: 1067,
    alt: "Houseboats among coconut palms on the Kerala backwaters",
    author: "Vyacheslav Argenberg",
    licence: "CC BY 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by/4.0",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Kerala_backwaters,_Houseboats,_India.jpg",
  },
  {
    src: "/backgrounds/taj-mahal.jpg",
    width: 1600,
    height: 1052,
    alt: "The Taj Mahal in Agra",
    author: "Yann; edited by King of Hearts",
    licence: "CC BY-SA 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Taj_Mahal,_Agra,_India_edit2.jpg",
  },
  {
    src: "/backgrounds/poovar-boats.jpg",
    width: 1600,
    height: 1067,
    alt: "Palm-thatched fishing boats on Poovar beach, Kerala, with coconut palms",
    author: "Hans A. Rosbach",
    licence: "CC BY-SA 3.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/3.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Puvar_20080220-1.jpg",
  },
  {
    src: "/backgrounds/red-fort.jpg",
    width: 1600,
    height: 900,
    alt: "The Red Fort's walls and Lahori Gate in Delhi",
    author: "A.Savin",
    licence: "Free Art License",
    licenceUrl: "http://artlibre.org/licence/lal/en",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Red_Fort_in_Delhi_03-2016_img3.jpg",
  },
];
