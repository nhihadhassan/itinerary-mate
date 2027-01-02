import { useEffect } from "react";

// Rendered without Clerk or local storage, so anyone can read it signed out.
// Keep it in step with cloud.tsx, sharing.tsx, store.ts and supabase/.
const contact = "nhihad.hassan@gmail.com";

export function Privacy() {
  useEffect(() => {
    document.title = "Atlas · Privacy";
  }, []);
  return (
    <main className="legal">
      <a href="/">← Back to Atlas</a>
      <h1>Privacy policy</h1>
      <p className="muted">Effective December 31, 2026</p>
      <p>
        Atlas is a small, personal trip planner run by Nhihad Hassan for
        themself and invited friends. This page says what it keeps, where it
        goes and how to remove it. Questions or requests:{" "}
        <a href={"mailto:" + contact}>{contact}</a>.
      </p>

      <h2>Without signing in</h2>
      <p>
        You can browse and plan without an account. Your trips, saved routes,
        notes, addresses, traveller names and profile photo thumbnails, imported backups, personal travel details, phrase practice and theme choice are stored in your
        browser on your device. Atlas does not upload them.
      </p>
      <p>
        Ticket files you add stay on your device, even when you are signed in.
        Anyone who can use your browser profile can open what is stored there.
      </p>

      <h2>Signing in</h2>
      <p>
        Accounts are handled by Clerk. You can sign in with email or with
        Google. Clerk receives your email address and, with Google, your name
        and profile picture. Clerk also sets cookies to keep you signed in and
        records technical details such as IP address, device, browser and
        sign-in times to protect accounts.
      </p>
      <p>
        From Google, Atlas asks only for your basic profile and email address,
        and uses them only to sign you in. It cannot read your Gmail, Drive,
        Calendar, contacts or other Google data.
      </p>

      <h2>Cloud sync</h2>
      <p>
        Sync is off until you turn it on for a device. It then uploads your
        trips and saved routes, including dates, notes, addresses, traveller names and any linked Atlas IDs, and deleted
        trips that are still in Recently deleted. They are stored with your
        account ID in a database hosted by Supabase. Ticket files and original
        backup files are not uploaded. Personal budgets, expenses, flight details, packing items, passport-country and visa review records, and phrase practice preferences are kept in your private account storage when sync is enabled. Other trip members cannot read this personal storage. Your reusable traveller directory and profile photo thumbnails are stored privately with your account when sync is enabled, so you can add the same people to other trips. The original images are not uploaded, and the thumbnails are not included in shared plans.
      </p>
      <p>
        Synced plans are not end-to-end encrypted. As the person running Atlas,
        I am technically able to read them. Do not put passwords, passport
        numbers or payment details in your plans.
      </p>

      <h2>AI itinerary drafts</h2>
      <p>
        Generating a draft is optional and requires an approved account and
        consent. Atlas sends the travel idea you type to Google Gemini using its
        free API tier. Google may use the prompt and response to improve its
        products. Do not enter personal or confidential information, actual
        travel dates or bookings. Atlas does not send existing plans, tickets or
        account details to Gemini. Atlas records a request identifier, account
        ID and request time to enforce usage limits. Drafts are suggestions and
        can be edited or discarded before saving.
      </p>
      <p>
        <a href="https://aistudio.google.com/docs/terms">
          Google Gemini API terms
        </a>
      </p>

      <h2>Sharing</h2>
      <p>
        Trip privacy controls allow private, public, and friends-only itineraries.
        Public trips appear in the public collection and can be viewed without an
        account. The owner may enable past trips to become public by default.
        Friends-only trips offer a revocable read-only link and a separate
        invitation link. Anyone with an active invitation can sign in or create
        an Atlas account and join as an editor. Trip members can change itinerary
        activities, and Atlas keeps a change history with the member's account,
        display name, time and previous and updated activity.
        The published itinerary includes names, activity notes, addresses, selected place photos and stop price estimates or confirmed quotes.
        Personal overview records, profile photos and tickets stay private.
        Owners can revoke access or replace invitation links. Previously downloaded
        copies cannot be recalled. Legacy shared copies can be managed from Profile.

      </p>

      <h2>Services Atlas relies on</h2>
      <ul>
        <li>
          Vercel hosts the website and receives ordinary web request logs.
        </li>
        <li>Clerk handles accounts and sign-in emails.</li>
        <li>Supabase runs sync and stores synced and shared plans.</li>
        <li>Google handles Google sign-in if you choose it.</li>
        <li>
          The illustrated map uses OpenFreeMap vector tiles and Mapzen Terrain
          Tiles hosted on Amazon S3. The street layer uses OpenStreetMap tiles.
          These services receive requested tile locations, your IP address and
          the Atlas site origin. Choose Offline overview to use the bundled map
          without requesting online map tiles. The elevation sources and their
          credits are listed in the{" "}
          <a
            href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md"
            target="_blank"
            rel="noreferrer"
          >
            terrain data attribution
          </a>
          .
        </li>
        <li>
          Automatic address lookup sends saved place addresses and destination
          context to Photon, which searches OpenStreetMap data. The browser
          saves matches locally. Turn off Automatically locate addresses on the
          map to stop automatic address searches. Searching for a place in Add stop also sends the search text and destination context to Photon.
        </li>
        <li>
          When you select a public place, Atlas may look up its name on Wikipedia
          and request matching image information from Wikimedia Commons. Wikimedia
          receives the selected place name or image request. Atlas checks the
          place coordinates for a match on your device. Image credits and selected
          photo references are stored with the stop.
        </li>
        <li>
          The Bank of Canada publishes indicative exchange rates. Atlas requests
          the public daily rates and caches them on your device for planning
          conversions. The request does not contain your trip, expenses or budget.
        </li>
        <li>
          Network route calculation sends the endpoints of walking and driving
          legs to the FOSSGIS OpenStreetMap routing service. It logs route
          requests. Rail traces use OpenFreeMap tiles on your device. Geometry
          is cached locally. Open Route details to turn off new automatic route
          calculations.
        </li>
        <li>
          If you open a stop’s map link, its address is sent to Google Maps or
          the site you linked.
        </li>
      </ul>
      <p>
        These providers may process data outside your country and keep their own
        logs and backups for a time. Atlas has no ads or analytics trackers, and
        I do not sell your data or use it to train AI models.
      </p>

      <h2>Keeping and deleting your data</h2>
      <p>
        Data on your device stays until you clear this site’s data in your
        browser. Signing out does not erase it. You can download your plans from
        Profile with Export my plans. Personal overview records have their own export, restore and clear actions in each trip’s Overview.
      </p>
      <p>
        Cloud data stays until you ask for it to be deleted. Deleting a trip in
        Atlas only moves it to Recently deleted. To delete your account, synced
        plans and shared copies, email{" "}
        <a href={"mailto:" + contact}>{contact}</a> from the address you sign in
        with. I will delete them within 30 days. Copies in provider backups
        expire on the provider’s schedule.
      </p>

      <h2>Changes</h2>
      <p>If this policy changes, the new version and date will appear here.</p>
    </main>
  );
}
