# Spec: Photo background of India

**Milestone:** M2 · **Status:** Done

## 1. Why
As a visitor, I want the home page to show real photos of India (coconut palms and boats on the backwaters, the Taj Mahal, the Red Fort), so that the planner feels like a trip across India and not a plain form.

## 2. Done when
<!-- Each line is something you can try in the browser. -->
- [x] When I open the home page, I see photos of coconut palms with boats, the Taj Mahal and the Red Fort behind the page, changing slowly from one to the next.
- [x] The heading, form, plan and changelog stay easy to read on top of the photos, on a phone and on a laptop.
- [x] At the bottom of the page, I see a credit for each photo: photographer, licence and a link to the source.
- [x] When my device is set to "reduce motion", I see one photo that doesn't change.
- [x] When a photo fails to load, I still see the current night-sky colours, and the page works.

## 3. Not now
- Photos that change with the chosen destination
- Videos or moving backgrounds other than the slow crossfade
- Uploading your own photos
- Any change to the planner itself (that's the city search spec)

---
<!-- Everything below is drafted by the AI and approved by you before any code. -->

## 4. Plan
- **Where the photos come from:** Wikimedia Commons, and only photos marked **public domain, CC0, CC BY or CC BY-SA**. These allow use on a website as long as we credit the photographer and link the licence. No photos from Google Images or random sites, since most of those are copyrighted.
- **Which photos:** 4 landscape photos:
  1. coconut palms along the Kerala backwaters with a boat or houseboat;
  2. a second palms-and-boats scene, such as a beach with fishing boats;
  3. the Taj Mahal;
  4. the Red Fort.

  **You approve the 4 picks** (with previews and licences) before they're added.
- **Files:**
  - `public/backgrounds/*.jpg` (new): the 4 photos, downloaded at about 1600 px wide, using Wikimedia's own resized copies.
  - `lib/backgrounds.ts` (new): for each photo, the file, a short description (alt text), the photographer, the licence and its link, and the source page.
  - `components/photo-background.tsx` (new): the photos stacked behind the page, fading from one to the next about every 8 seconds, using CSS only. A dark gradient on top keeps text readable. It shows one still photo when "reduce motion" is on.
  - `app/page.tsx`: uses the photo background in place of the rangoli art, and adds a "Photo credits" line at the bottom. The night-sky colours stay underneath as a fallback.
  - `components/rangoli.tsx`: removed, since nothing will use it.
  - `README.md`: folder tour, and a note on where the photos come from and how to swap one.
- **Loading:** the first photo loads straight away with `next/image` and the others after it, so the page stays fast. No new dependencies.
- **No model call** and no data shapes. This is visual only.

## 5. Tasks
- [x] 1. Find 4 suitable photos on Wikimedia Commons and check each licence. List them here with links for **your approval**.

  **Picks (waiting for your approval):**

  | # | Photo | Photographer | Licence |
  | --- | --- | --- | --- |
  | 1 | [Houseboats among coconut palms, Kerala backwaters](https://commons.wikimedia.org/wiki/File:Kerala_backwaters,_Houseboats,_India.jpg) | Vyacheslav Argenberg | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) |
  | 2 | [Palm-thatched fishing boats on Poovar beach, Kerala](https://commons.wikimedia.org/wiki/File:Puvar_20080220-1.jpg) (Featured picture) | Hans A. Rosbach | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
  | 3 | [Taj Mahal, Agra](https://commons.wikimedia.org/wiki/File:Taj_Mahal,_Agra,_India_edit2.jpg) (Featured picture) | Yann; edited by King of Hearts | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
  | 4 | [Red Fort walls and Lahori Gate, Delhi](https://commons.wikimedia.org/wiki/File:Red_Fort_in_Delhi_03-2016_img3.jpg) (Quality image) | A.Savin | [Free Art License](http://artlibre.org/licence/lal/en) |

  Spare, if you'd rather swap one: [fisherman in a canoe on the backwaters, palms behind](https://commons.wikimedia.org/wiki/File:Kerala_backwater_20080218-11.jpg) (Hans A. Rosbach, CC BY-SA 3.0, Featured picture).
- [x] 2. Download the approved photos into `public/backgrounds/` and add `lib/backgrounds.ts` with their credits.
- [x] 3. Add `components/photo-background.tsx` (crossfade, dark overlay, reduce-motion) and use it on the home page in place of the rangoli.
- [x] 4. Add the photo credits at the bottom of the page, update the changelog and README, run lint and build, and check readability at phone and laptop sizes.

## 6. Check
- [x] Every line in "Done when" is true (confirmed by the owner before shipping). Screenshots confirmed readability (laptop and 390 px phone), the credits, and the reduce-motion still photo. The crossfade timing and the fallback when a photo fails weren't captured.
- [x] `docs/critic-checklist.md` passes (no key, model or data changes; no new dependencies), except the "after pushing" items, which wait for the push
- [x] `npm run lint` and `npm run build` pass, also with no API key set
