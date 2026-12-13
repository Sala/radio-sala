<script>
import { requestJson } from "../api.js";

const EMPTY = {
  favoriteDjIds: [],
  breakEveryNSongs: 2,
  breakLength: "medium",
  breakMaxSeconds: 40,
  topicToday: true,
  topicNextSong: true,
  topicWeather: false,
  weatherCity: "",
  topicEvents: false,
  eventsScope: "world",
};

export default {
  name: "Settings",
  data() {
    return {
      djs: [],
      form: { ...EMPTY, favoriteDjIds: [] },
      problem: "",
      saved: "",
      speechNote: "",
      busy: false,
      allowedEmails: [],
      allowlistRule: "",
      newAllowedEmail: "",
      allowlistBusy: false,
      allowlistMessage: "",
      allowlistProblem: "",
    };
  },
  computed: {
    canRemoveAllowed() {
      return this.allowedEmails.length > 1;
    },
  },
  mounted() {
    this.load();
  },
  methods: {
    async load() {
      const [djs, settings, status, allowlist] = await Promise.all([
        requestJson("/api/djs"),
        requestJson("/api/settings"),
        requestJson("/api/status"),
        requestJson("/api/allowlist"),
      ]);
      if (!djs.ok || !settings.ok) {
        const failed = !djs.ok ? djs : settings;
        this.problem = failed.body && failed.body.error ? failed.body.error : "Settings did not load.";
        return;
      }
      this.djs = djs.body.djs;
      this.form = {
        favoriteDjIds: settings.body.favoriteDjIds.slice(),
        breakEveryNSongs: settings.body.breakEveryNSongs,
        breakLength: settings.body.breakLength,
        breakMaxSeconds: settings.body.breakMaxSeconds,
        topicToday: settings.body.topicToday,
        topicNextSong: settings.body.topicNextSong,
        topicWeather: settings.body.topicWeather,
        weatherCity: settings.body.weatherCity,
        topicEvents: settings.body.topicEvents,
        eventsScope: settings.body.eventsScope,
      };
      this.speechNote = status.body && status.body.speechNote ? status.body.speechNote : "";
      if (!allowlist.ok) {
        this.allowlistProblem = allowlist.body && allowlist.body.error
          ? allowlist.body.error
          : "The allowlist did not load.";
        return;
      }
      this.allowedEmails = allowlist.body.emails || [];
      this.allowlistRule = allowlist.body.rule || "";
      this.allowlistProblem = "";
    },
    toggleDj(id, checked) {
      const next = this.form.favoriteDjIds.filter((djId) => djId !== id);
      if (checked) next.push(id);
      this.form.favoriteDjIds = next;
    },
    async save() {
      this.problem = "";
      this.saved = "";
      this.busy = true;
      const result = await requestJson("/api/settings", {
        method: "PUT",
        body: JSON.stringify({
          ...this.form,
          breakEveryNSongs: Number(this.form.breakEveryNSongs),
          breakMaxSeconds: Number(this.form.breakMaxSeconds),
        }),
      });
      this.busy = false;
      if (!result.ok) {
        this.problem = result.body && result.body.error ? result.body.error : "Settings were not saved.";
        return;
      }
      this.saved = "Saved. This applies to the next station you start.";
    },
    async addAllowedEmail() {
      this.allowlistProblem = "";
      this.allowlistMessage = "";
      this.allowlistBusy = true;
      const result = await requestJson("/api/allowlist", {
        method: "POST",
        body: JSON.stringify({ email: this.newAllowedEmail }),
      });
      this.allowlistBusy = false;
      if (!result.ok) {
        this.allowlistProblem = result.body && result.body.error
          ? result.body.error
          : "That email was not added.";
        return;
      }
      this.allowedEmails = result.body.emails || [];
      this.newAllowedEmail = "";
      this.allowlistMessage = `${result.body.email} can sign in now.`;
    },
    async removeAllowedEmail(email) {
      this.allowlistProblem = "";
      this.allowlistMessage = "";
      if (!this.canRemoveAllowed) {
        this.allowlistProblem = "Keep at least one allowed email so someone can still sign in.";
        return;
      }
      this.allowlistBusy = true;
      const result = await requestJson("/api/allowlist", {
        method: "DELETE",
        body: JSON.stringify({ email }),
      });
      this.allowlistBusy = false;
      if (!result.ok) {
        this.allowlistProblem = result.body && result.body.error
          ? result.body.error
          : "That email was not removed.";
        return;
      }
      this.allowedEmails = result.body.emails || [];
      this.allowlistMessage = `${result.body.email} can no longer sign in.`;
    },
  },
};
</script>

<template>
  <section class="panel settings">
    <p class="kicker">Booth</p>
    <h1>Settings</h1>
    <p class="lede">Favorites decide who shows up on the start screen. Breaks use the cadence and topics from the moment a station starts.</p>
    <form @submit.prevent="save">
      <fieldset>
        <legend>DJs on the start screen</legend>
        <label v-for="dj in djs" :key="dj.id" class="check">
          <input
            type="checkbox"
            :checked="form.favoriteDjIds.includes(dj.id)"
            @change="toggleDj(dj.id, $event.target.checked)"
          />
          <span><strong>{{ dj.name }}</strong> <small>{{ dj.blurb }}</small></span>
        </label>
      </fieldset>
      <label for="cadence">Break every N songs</label>
      <input id="cadence" v-model.number="form.breakEveryNSongs" type="number" min="1" max="12" />
      <label for="length">Break length</label>
      <select id="length" v-model="form.breakLength">
        <option value="short">Short</option>
        <option value="medium">Medium</option>
        <option value="long">Long</option>
        <option value="random">Random</option>
      </select>
      <label for="max">Max break, seconds</label>
      <input id="max" v-model.number="form.breakMaxSeconds" type="number" min="8" max="180" />
      <p class="hint">Short, medium, long, and random all stop at this max.</p>
      <fieldset>
        <legend>Topics</legend>
        <label class="check"><input v-model="form.topicToday" type="checkbox" /> <span>Trivia about today, from Wikipedia</span></label>
        <label class="check"><input v-model="form.topicNextSong" type="checkbox" /> <span>Trivia about the next song or artist, from the real title and artist</span></label>
        <label class="check"><input v-model="form.topicWeather" type="checkbox" /> <span>Weather for a city, from Open-Meteo</span></label>
        <label for="city">City</label>
        <input id="city" v-model="form.weatherCity" maxlength="80" autocomplete="address-level2" :disabled="!form.topicWeather" />
        <label class="check"><input v-model="form.topicEvents" type="checkbox" /> <span>Recent events, from GDELT or BBC headlines</span></label>
        <label for="scope">Events scope</label>
        <select id="scope" v-model="form.eventsScope" :disabled="!form.topicEvents">
          <option value="world">World</option>
          <option value="romania">Romania</option>
          <option value="music">Music</option>
        </select>
      </fieldset>
      <button type="submit" :disabled="busy">{{ busy ? "Saving…" : "Save settings" }}</button>
    </form>
    <p v-if="saved" class="saved">{{ saved }}</p>
    <p v-if="problem" class="problem">{{ problem }}</p>

    <section class="allowlist">
      <h2>Allowed Google emails</h2>
      <p class="hint">Only these accounts can sign in and change settings. Share links stay public and listen-only.</p>
      <p v-if="allowlistRule" class="hint">{{ allowlistRule }}</p>
      <ul v-if="allowedEmails.length" class="allowlist-list">
        <li v-for="entry in allowedEmails" :key="entry.email">
          <span>{{ entry.email }}</span>
          <button
            type="button"
            class="mood"
            :disabled="allowlistBusy || !canRemoveAllowed"
            @click="removeAllowedEmail(entry.email)"
          >
            Remove
          </button>
        </li>
      </ul>
      <p v-else class="hint">No emails are on the allowlist yet.</p>
      <form class="allowlist-add" @submit.prevent="addAllowedEmail">
        <label for="allowed-email">Add email</label>
        <div class="opener">
          <input
            id="allowed-email"
            v-model="newAllowedEmail"
            type="email"
            maxlength="254"
            autocomplete="email"
            placeholder="name@example.com"
            :disabled="allowlistBusy"
          />
          <button type="submit" :disabled="allowlistBusy || !newAllowedEmail.trim()">
            {{ allowlistBusy ? "Working…" : "Add" }}
          </button>
        </div>
      </form>
      <p v-if="allowlistMessage" class="saved">{{ allowlistMessage }}</p>
      <p v-if="allowlistProblem" class="problem">{{ allowlistProblem }}</p>
    </section>

    <p v-if="speechNote" class="dev-note">{{ speechNote }}</p>
  </section>
</template>
