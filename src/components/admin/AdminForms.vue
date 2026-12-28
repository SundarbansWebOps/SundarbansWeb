<!-- Organizer forms: house, region, community or bound to an event. Question order is stored as
     given. The invite link is WhatsApp-only and shown to a student after they submit, not before. -->
<template>
  <div>
    <div class="adm-toolbar between">
      <p class="adm-note" role="status">
        <template v-if="hasFormFilters">
          Showing {{ filteredForms.length }} of {{ mine.length }}
          {{ mine.length === 1 ? 'form' : 'forms' }}
        </template>
        <template v-else>
          {{ mine.length }} form{{ mine.length === 1 ? '' : 's' }}
          {{ isWebOps ? 'in the house' : 'you can manage' }} </template
        >.
      </p>
      <button type="button" class="adm-btn mari" @click="edit()">New form</button>
    </div>
    <AdminFilters
      v-if="mine.length"
      class="filters"
      role="search"
      aria-label="Filter forms"
      :count="formFilterCount"
    >
      <template #search>
        <label class="adm-field grow">
          <span>Search</span>
          <input
            ref="formSearchInput"
            v-model.trim="formQuery"
            class="adm-input"
            type="search"
            maxlength="100"
            placeholder="Search title, event, or scope"
            @keydown.esc.prevent="formQuery = ''"
          />
        </label>
      </template>
      <label class="adm-field">
        <span>Status</span>
        <AdminSelect v-model="formStatusFilter" :options="FORM_STATUS_FILTERS" />
      </label>
      <label class="adm-field">
        <span>Kind</span>
        <AdminSelect v-model="kindFilter" :options="formKindFilters" />
      </label>
      <label v-if="seesAllScopes" class="adm-field">
        <span>Scope</span>
        <AdminSelect
          v-model="scopeFilter"
          :options="FORM_SCOPE_FILTERS"
          @change="onFormScopeFilter"
        />
      </label>
      <label v-if="seesAllScopes && scopeFilter === 'region'" class="adm-field">
        <span>Region</span>
        <AdminSelect
          v-model="regionFilter"
          :options="[{ id: null, name: 'All regions' }, ...lookups.regions]"
          value-key="id"
          label-key="name"
        />
      </label>
      <label v-if="seesAllScopes && scopeFilter === 'community'" class="adm-field">
        <span>Community</span>
        <AdminSelect
          v-model="communityFilter"
          :options="[{ id: null, name: 'All communities' }, ...lookups.communities]"
          value-key="id"
          label-key="name"
        />
      </label>
      <label class="adm-field">
        <span>Sort</span>
        <AdminSelect v-model="formSort" :options="FORM_SORT_FILTERS" />
      </label>
      <button v-if="hasFormFilters" type="button" class="adm-btn ghost" @click="clearFormFilters">
        Clear
      </button>
    </AdminFilters>
    <p v-if="error" class="adm-msg err" role="alert">{{ error }}</p>
    <p v-if="notice" class="adm-msg ok" role="status">{{ notice }}</p>

    <ul v-if="filteredForms.length" class="adm-list">
      <li v-for="f in filteredForms" :key="f.id" class="adm-row">
        <div>
          <b>{{ f.title }}</b>
          <div class="adm-meta">
            <span>{{ scopeOf(f) }}</span>
            <span v-if="formRowStatus(f) === 'pending_delete'" class="adm-badge mari"
              >waiting to be removed</span
            >
            <span v-else-if="formRowStatus(f) === 'pending'" class="adm-badge mari"
              >waiting for approval</span
            >
            <span v-else-if="formRowStatus(f) === 'archived'" class="adm-badge">archived</span>
            <span v-else-if="formRowStatus(f) === 'draft'" class="adm-badge">draft</span>
            <span v-else-if="formRowStatus(f) === 'scheduled'" class="adm-badge">scheduled</span>
            <span v-else-if="formRowStatus(f) === 'open'" class="adm-badge mari">
              open to audience
            </span>
            <span v-else class="adm-badge">closed</span>
            <span v-if="f.form_kind && f.form_kind !== 'general'" class="adm-badge">{{
              KIND_LABEL[f.form_kind] || f.form_kind
            }}</span>
            <span v-if="f.event_id" class="adm-badge">event registration</span>
            <span v-if="f.joins_community" class="adm-badge">adds to community</span>
          </div>
        </div>
        <div class="adm-chips">
          <button
            v-if="canShare(f) && !(phone && hasMenu(f))"
            type="button"
            class="adm-btn ghost small"
            @click="copyFormLink(f)"
          >
            {{ copiedFormId === f.id ? 'Link copied' : 'Copy link' }}
          </button>
          <button
            v-if="f.pending_request_mine"
            type="button"
            class="adm-btn danger small"
            :disabled="busy"
            @click="cancelPending(f)"
          >
            Cancel request
          </button>
          <template v-else-if="f.can_manage !== false">
            <button type="button" class="adm-btn ghost small" @click="edit(f)">Edit</button>
            <button type="button" class="adm-btn ghost small" @click="openResponses(f)">
              Responses
              <span
                v-if="f.response_count != null"
                class="btn-count"
                :class="{ zero: !f.response_count }"
                >{{ f.response_count }}</span
              >
            </button>
            <AdminMore :title="f.title">
              <button
                v-if="phone && canShare(f)"
                type="button"
                class="adm-btn ghost small"
                @click="copyFormLink(f)"
              >
                Copy link
              </button>
              <button
                type="button"
                :class="['adm-btn', 'small', f.archived_at ? 'ghost' : 'danger']"
                @click="archive(f)"
              >
                {{ f.archived_at ? 'Restore' : 'Archive' }}
              </button>
              <button
                v-if="isSuperAdmin"
                type="button"
                class="adm-btn danger small"
                :disabled="busy"
                @click="removeForm(f)"
              >
                Remove
              </button>
              <button
                v-else
                type="button"
                class="adm-btn danger small"
                :disabled="busy"
                @click="askRemoveForm(f)"
              >
                Ask Super Admin to remove
              </button>
            </AdminMore>
          </template>
        </div>
      </li>
    </ul>
    <p v-else-if="!loading && mine.length && hasFormFilters" class="adm-empty">
      No forms match these filters.
      <button type="button" class="adm-btn ghost small" @click="clearFormFilters">
        Clear filters
      </button>
    </p>
    <p v-else-if="!loading" class="adm-empty">No forms in your scope yet.</p>

    <AdminDialog
      v-if="form"
      ref="dlg"
      wide
      :title="form.id ? 'Edit form' : 'New form'"
      @close="onEditorClose"
    >
      <template v-if="canShareForms && form.id && form.published_at && !form.archived_at" #head>
        <button type="button" class="adm-btn ghost small" @click="copyFormLink(form)">
          {{ copiedFormId === form.id ? 'Link copied' : 'Copy link' }}
        </button>
      </template>
      <form :id="editorId" class="editor" @submit.prevent="save(false)">
        <p v-if="form.archived_at" class="adm-note">
          Archived forms stay available to organizers and can be restored.
        </p>
        <p v-if="form.pending_request_id" class="adm-note">
          {{ pendingFormNote }}
        </p>
        <p v-else-if="form.published_at" class="adm-note">
          This form is published. Saving changes updates it straight away.{{
            approvalScope ? ' If you unpublish it, a Super Admin has to approve it again.' : ''
          }}
        </p>

        <section class="grp" aria-labelledby="form-details-heading">
          <h3 id="form-details-heading" class="adm-kicker">Details</h3>
          <div class="adm-form">
            <label class="adm-field wide">
              <span>Title</span>
              <input
                v-model.trim="form.title"
                class="adm-input"
                required
                maxlength="200"
                :disabled="eventCopyLock"
              />
              <small v-if="eventCopyLock">From the event. Edit it there.</small>
            </label>
            <label class="adm-field wide">
              <span>Description</span>
              <textarea
                v-model.trim="form.description"
                class="adm-input"
                maxlength="4000"
                :disabled="eventCopyLock"
              />
              <small v-if="eventCopyLock">From the event. Edit it there.</small>
            </label>
          </div>
        </section>

        <section class="grp" aria-labelledby="form-banner-heading">
          <h3 id="form-banner-heading" class="adm-kicker">Banner</h3>
          <p class="adm-note">
            Shown full width above the title. Save the form once before you add a banner.
          </p>
          <figure v-if="form.banner_url" class="banner-preview">
            <img :src="form.banner_url" :alt="form.banner_alt || ''" />
          </figure>
          <div class="adm-form">
            <label class="adm-field wide">
              <span>Banner alt text (optional)</span>
              <input v-model.trim="form.banner_alt" class="adm-input" maxlength="300" />
              <small>Read aloud by screen readers. Leave empty if the picture is decoration.</small>
            </label>
          </div>
          <div class="adm-chips">
            <button
              type="button"
              class="adm-btn ghost small"
              :disabled="!form.id || bannerBusy"
              @click="bannerInput?.click()"
            >
              {{ form.banner_url ? 'Replace banner' : 'Upload banner' }}
            </button>
            <button
              v-if="form.banner_url"
              type="button"
              class="adm-btn danger small"
              :disabled="bannerBusy"
              @click="removeBanner"
            >
              Remove banner
            </button>
            <input ref="bannerInput" type="file" accept="image/*" hidden @change="onBannerPick" />
          </div>
          <p v-if="bannerBusy" class="adm-note" role="status">Uploading the banner…</p>
          <p v-else-if="bannerNotice" class="adm-msg" role="status">{{ bannerNotice }}</p>
          <p v-if="bannerError" class="adm-msg err" role="alert">{{ bannerError }}</p>
        </section>

        <section class="grp" aria-labelledby="form-audience-heading">
          <h3 id="form-audience-heading" class="adm-kicker">Placement &amp; ownership</h3>
          <div class="adm-form">
            <label class="adm-field">
              <span>Form kind</span>
              <AdminSelect v-model="form.form_kind" :options="formKindOptions" />
              <small>{{ kindHint }}</small>
            </label>
            <label class="adm-field">
              <span>Scope</span>
              <AdminSelect
                v-model="form.scope"
                :options="scopeOptions"
                :disabled="eventBoundLock"
                @change="onScope"
              />
            </label>
            <label
              v-if="form.form_kind === 'group' || form.form_kind === 'recruitment'"
              class="adm-field"
            >
              <span>{{
                form.form_kind === 'recruitment' ? 'Short card title (optional)' : 'Group label'
              }}</span>
              <input v-model.trim="form.group_label" class="adm-input" maxlength="80" />
              <small v-if="form.form_kind === 'recruitment'"
                >Shown on the Recruitment card instead of the full title.</small
              >
            </label>
            <label
              v-if="form.form_kind === 'group' || form.form_kind === 'recruitment'"
              class="adm-field wide"
            >
              <span>{{
                form.form_kind === 'recruitment' ? 'Short card summary (optional)' : 'Group purpose'
              }}</span>
              <input v-model.trim="form.group_purpose" class="adm-input" maxlength="300" />
              <small>{{
                form.form_kind === 'recruitment'
                  ? 'Shown on the Recruitment card below the title.'
                  : 'Copy from the verified source. Applicants see it beside the group label.'
              }}</small>
            </label>
            <label v-if="form.scope === 'region'" class="adm-field">
              <span>Region</span>
              <AdminSelect
                v-model="form.region_id"
                :options="lookups.regions"
                value-key="id"
                label-key="name"
                :disabled="isRc"
              />
            </label>
            <label v-if="form.scope === 'community'" class="adm-field">
              <span>Community</span>
              <AdminSelect
                v-model="form.community_id"
                :options="lookups.communities"
                value-key="id"
                label-key="name"
                :disabled="isHead"
              />
            </label>
            <label v-if="form.scope === 'event'" class="adm-field">
              <span>Event</span>
              <AdminSelect
                v-model="form.event_id"
                :options="eventSelectOptions"
                :disabled="eventBoundLock"
              />
              <small>{{
                bindableEvents.length
                  ? 'No-form events do not take a registration form.'
                  : 'No event can take a form. No-form events do not take one.'
              }}</small>
            </label>
            <p class="adm-note wide">
              <b>Who can open it:</b> {{ audience.who
              }}<template v-if="audience.review"><br />{{ audience.review }}</template>
            </p>
            <p v-if="ownershipChange" class="adm-msg err wide">
              {{ ownershipChange }}
            </p>
            <label
              v-if="form.scope === 'community' && form.form_kind !== 'recruitment'"
              class="adm-check wide"
            >
              <input v-model="form.joins_community" type="checkbox" />
              <span>Joins the community: approving a response adds the student to it</span>
            </label>
            <p
              v-if="
                form.scope === 'community' && form.form_kind === 'general' && form.joins_community
              "
              class="adm-note wide"
            >
              General forms are link-only. Choose Group application above if you also want this
              listed under Your WhatsApp groups.
            </p>
          </div>
        </section>

        <section class="grp" aria-labelledby="form-responses-heading">
          <h3 id="form-responses-heading" class="adm-kicker">Responses</h3>
          <div class="adm-form">
            <label class="adm-check wide">
              <input v-model="form.is_open" type="checkbox" />
              <span>Accepting responses</span>
            </label>
            <label class="adm-field">
              <span>Opens</span>
              <input v-model="form.opens" class="adm-input" type="datetime-local" />
            </label>
            <label class="adm-field">
              <span>Closes</span>
              <input
                v-if="panbsCloses"
                :value="toLocal(panbsCloses)"
                class="adm-input"
                type="datetime-local"
                disabled
              />
              <input v-else v-model="form.closes" class="adm-input" type="datetime-local" />
            </label>
            <p v-if="panbsCloses" class="adm-note wide">
              PAN BS registration closes 10 minutes before the event starts, when Join opens. To
              close it earlier, untick Accepting responses.
            </p>
            <p v-else class="adm-note wide">
              Times follow your device clock (India time). Leave a date empty for no limit.{{
                form.form_kind === 'recruitment' && !form.closes
                  ? " Without a closing time, the card says 'Open until the team closes it'."
                  : ''
              }}
            </p>
          </div>
        </section>

        <section class="grp" aria-labelledby="form-cohorts-heading">
          <h3 id="form-cohorts-heading" class="adm-kicker">Audience</h3>
          <AdminCohortSelect v-if="cohorts" v-model="form.audience_cohorts" :cohorts="cohorts" />
        </section>

        <section class="grp" aria-labelledby="form-invite-heading">
          <h3 id="form-invite-heading" class="adm-kicker">WhatsApp invite</h3>
          <div class="adm-form">
            <label class="adm-field wide">
              <span>WhatsApp invite (optional)</span>
              <input
                v-model.trim="form.invite_url"
                class="adm-input"
                type="url"
                :disabled="form.remove_invite"
                placeholder="https://chat.whatsapp.com/…"
              />
              <small>
                {{
                  form.form_kind === 'recruitment'
                    ? 'Every applicant sees this link right after submitting, before review. Leave empty if only selected people should join a team group later. Use a chat.whatsapp.com or wa.me HTTPS link.'
                    : 'Students see it only after they submit. Use a chat.whatsapp.com or wa.me HTTPS link. A saved invite stays private; enter a new link to replace it.'
                }}
              </small>
            </label>
            <label v-if="form.id" class="adm-check wide" :class="{ danger: form.remove_invite }">
              <input v-model="form.remove_invite" type="checkbox" />
              <span>Remove the saved WhatsApp invite</span>
            </label>
          </div>
        </section>

        <section class="grp" aria-labelledby="form-questions-heading">
          <h3 id="form-questions-heading" class="adm-kicker">Questions</h3>
          <p class="adm-note">Students answer in this order.</p>
          <p v-if="layoutProblem" class="adm-msg err" aria-live="polite">{{ layoutProblem }}</p>
          <ol class="questions">
            <li v-for="(field, i) in form.fields" :key="field._id" class="adm-card question">
              <div class="question-head">
                <span class="adm-kicker">{{ blockKind(field) }}</span>
                <div v-if="!field.fixed" class="adm-chips">
                  <button
                    type="button"
                    class="adm-btn ghost small"
                    :disabled="i === fixedCount"
                    @click="move(i, -1)"
                  >
                    Move up
                  </button>
                  <button
                    type="button"
                    class="adm-btn ghost small"
                    :disabled="i === form.fields.length - 1"
                    @click="move(i, 1)"
                  >
                    Move down
                  </button>
                  <button
                    type="button"
                    class="adm-btn danger small"
                    @click="form.fields.splice(i, 1)"
                  >
                    Remove
                  </button>
                </div>
              </div>
              <div class="adm-form">
                <label class="adm-field wide">
                  <span>{{
                    field.type === 'section'
                      ? 'Heading'
                      : field.type === 'page_break'
                        ? 'Page name'
                        : 'Question'
                  }}</span>
                  <input
                    v-model.trim="field.label"
                    class="adm-input"
                    :required="field.type !== 'page_break'"
                    maxlength="300"
                    @change="syncKey(field, i)"
                  />
                  <small v-if="field.type === 'page_break'"
                    >For your reference. Members see “Page n of m”.</small
                  >
                </label>
                <label v-if="isQuestion(field) && !field.fixed" class="adm-field">
                  <span>Answer type</span>
                  <AdminSelect v-model="field.type" :options="TYPE_OPTIONS" />
                </label>
                <label class="adm-field wide">
                  <span>Help text (optional)</span>
                  <textarea v-model="field.description" class="adm-input" maxlength="2000" />
                </label>
                <div v-if="field.type !== 'section' && field.type !== 'page_break'" class="checks">
                  <label class="adm-check">
                    <input
                      v-if="field.fixed && field.fixed !== 'phone'"
                      type="checkbox"
                      checked
                      disabled
                    />
                    <input v-else v-model="field.required" type="checkbox" />
                    <span>Required</span>
                  </label>
                  <label v-if="isChoice(field) && !field.fixed" class="adm-check">
                    <input v-model="field.allow_other" type="checkbox" />
                    <span>Allow “Other”</span>
                  </label>
                </div>
                <AdminOptionList v-if="isChoice(field) && !field.fixed" v-model="field.options" />
                <p v-if="field.fixed === 'house'" class="adm-note wide">
                  Guests pick from the 12 IITM BS houses, or “Not allotted yet”.
                </p>
                <p v-if="field.fixed === 'level'" class="adm-note wide">
                  Students pick {{ BS_LEVELS.join(', ') }}.
                </p>
                <template v-if="field.type === 'file'">
                  <label class="adm-field">
                    <span>Accept</span>
                    <AdminSelect v-model="field.accept" :options="ACCEPT_OPTIONS" />
                  </label>
                  <label class="adm-field">
                    <span>Most files</span>
                    <input
                      v-model.number="field.max_files"
                      class="adm-input"
                      type="number"
                      min="1"
                      max="10"
                      step="1"
                      inputmode="numeric"
                    />
                    <small>1 to 10 files per member.</small>
                  </label>
                </template>
                <details v-if="!field.fixed" class="advanced wide">
                  <summary>Advanced</summary>
                  <div class="adm-form advanced-body">
                    <label class="adm-field">
                      <span>Key</span>
                      <input
                        v-model.trim="field.key"
                        class="adm-input mono"
                        required
                        maxlength="64"
                      />
                      <small>Identifies the answer. Must be unique in this form.</small>
                    </label>
                    <label v-if="isQuestion(field)" class="adm-field">
                      <span>Prefill from profile</span>
                      <AdminSelect v-model="field.prefill" :options="PREFILL_OPTIONS" />
                    </label>
                  </div>
                </details>
              </div>
            </li>
          </ol>
          <div class="add-row" role="group" aria-label="Add to the form">
            <button type="button" class="adm-btn ghost" @click="addBlock('text')">
              Add question
            </button>
            <button type="button" class="adm-btn ghost" @click="addBlock('file')">
              Add file upload
            </button>
            <button type="button" class="adm-btn ghost" @click="addBlock('section')">
              Add section header
            </button>
            <button type="button" class="adm-btn ghost" @click="addBlock('page_break')">
              Add page break
            </button>
          </div>
        </section>
      </form>

      <template #footer>
        <p v-if="formError" class="adm-msg err foot-msg" role="alert">{{ formError }}</p>
        <AdminMore v-if="form.id && !form.pending_request_id" :title="form.title">
          <button
            v-if="form.published_at && !form.pending_request_id"
            type="button"
            class="adm-btn danger push"
            :disabled="busy"
            @click="save('unpublish')"
          >
            Unpublish
          </button>
          <button
            v-if="form.id && isSuperAdmin && !form.pending_request_id"
            type="button"
            class="adm-btn danger"
            :disabled="busy"
            @click="removeForm(form)"
          >
            Remove form
          </button>
          <button
            v-else-if="form.id && !isSuperAdmin && !form.pending_request_id"
            type="button"
            class="adm-btn danger"
            :disabled="busy"
            @click="askRemoveForm(form)"
          >
            Ask Super Admin to remove
          </button>
        </AdminMore>
        <template v-if="form.published_at">
          <button type="submit" class="adm-btn mari" :form="editorId" :disabled="busy">
            Save changes
          </button>
        </template>
        <template v-else>
          <button type="submit" class="adm-btn ghost" :form="editorId" :disabled="busy">
            Save draft
          </button>
          <button type="button" class="adm-btn mari" :disabled="busy" @click="save('publish')">
            {{ approvalScope ? 'Ask a Super Admin to publish' : 'Publish' }}
          </button>
        </template>
      </template>
    </AdminDialog>

    <AdminDialog
      v-if="responsesFor"
      ref="respDlg"
      fullscreen
      :title="`${responsesFor.title} responses`"
      @close="closeResponses"
    >
      <div class="resp-bar">
        <a
          v-if="isSuperAdmin && driveFolder"
          class="adm-btn ghost small"
          :href="`https://drive.google.com/drive/folders/${encodeURIComponent(driveFolder)}`"
          target="_blank"
          rel="noopener noreferrer"
        >
          Open Drive folder
        </a>
        <p class="adm-note" aria-live="polite">
          <template v-if="!respLoading && !respError">
            <template v-if="takesGuests">
              <b>{{ rows.length }}</b>
              {{ rows.length === 1 ? 'registration' : 'registrations' }}
            </template>
            <template v-else>
              <b>{{ rows.length }}</b>
              {{ rows.length === 1 ? 'response' : 'responses' }}
            </template>
            <template v-if="tracksAdds"> · {{ addedCount }} added</template>
            · {{ responseFields.length }}
            {{ responseFields.length === 1 ? 'question' : 'questions' }}
            <span class="resp-scope"> · {{ scopeOf(responsesFor) }}</span>
          </template>
        </p>
        <button
          type="button"
          class="adm-btn ghost small"
          :disabled="respLoading || !shownResponses.length"
          @click="downloadResponses"
        >
          Download CSV
        </button>
      </div>
      <!-- One filter row: who (PAN BS only), then what applies to them: on a form that tracks
           WhatsApp adds, added or not (everyone) plus house (guests); otherwise review status
           (members) or house (guests). Then sort. -->
      <div v-if="rows.length" class="resp-tools">
        <div class="resp-filters">
          <div v-if="takesGuests" class="seg" role="group" aria-label="Show">
            <button
              v-for="o in WHO_FILTERS"
              :key="o.value"
              type="button"
              :aria-pressed="whoFilter === o.value"
              @click="showWho(o.value)"
            >
              {{ o.label }} <span class="n">{{ whoCounts[o.value] }}</span>
            </button>
          </div>
          <label v-if="tracksAdds" class="sort">
            <span>Group</span>
            <AdminSelect v-model="addedFilter" :options="groupOptions" />
          </label>
          <label v-if="showHouseFilter" class="sort">
            <span>House</span>
            <AdminSelect v-model="guestHouse" :options="guestHouses" />
          </label>
          <label v-else-if="showReviewFilter" class="sort">
            <span>Review</span>
            <AdminSelect v-model="statusFilter" :options="reviewOptions" />
          </label>
          <button
            v-if="statusFilter !== 'all' || guestHouse !== 'all' || addedFilter !== 'all'"
            type="button"
            class="adm-btn ghost small"
            @click="clearFilter"
          >
            Clear
          </button>
        </div>
        <label class="sort">
          <span>Sort</span>
          <AdminSelect v-model="sortOrder" :options="SORT_ORDERS" />
        </label>
      </div>
      <p v-if="respError" class="adm-msg err" role="alert">{{ respError }}</p>
      <p v-if="reviewError" class="adm-msg err" role="alert">{{ reviewError }}</p>
      <p v-if="refreshNotice" class="adm-msg" role="status">{{ refreshNotice }}</p>
      <p v-if="respLoading" class="adm-empty" role="status">Loading responses…</p>
      <p v-else-if="!rows.length && !respError" class="adm-empty">Nobody has answered yet.</p>
      <p v-else-if="rows.length && !shownResponses.length" class="adm-empty">
        Nobody matches this filter.
      </p>
      <div v-else-if="shownResponses.length" class="resp-wrap">
        <table class="resp">
          <thead>
            <tr>
              <th scope="col" class="who">Submitted by</th>
              <th scope="col">Submitted</th>
              <th scope="col" class="review">{{ tracksAdds ? 'Added to group' : 'Review' }}</th>
              <th v-for="f in responseFields" :key="f.identity" scope="col">{{ f.label }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in shownResponses" :key="`${r.guestForm ? 'g' : 'm'}:${r.id}`">
              <td class="who">
                <span
                  v-if="!r.guestForm"
                  class="serial"
                  :title="`Response ${r.serial} in order received`"
                  >#{{ r.serial }}</span
                >
                {{ r.email }}
                <small v-if="memberName(r)" class="member-name">{{ memberName(r) }}</small>
                <small v-if="r.guestForm && r.phone" class="member-name">{{ r.phone }}</small>
                <span v-if="takesGuests" class="kind">
                  <span v-if="r.kind === 'member'" class="adm-badge mari">Member</span>
                  <span v-else class="adm-badge">Guest</span>
                </span>
              </td>
              <td class="when">
                {{ day(r.submitted_at) }}
                <small v-if="r.resubmitted_at" class="resent"
                  >Resent {{ day(r.resubmitted_at) }}</small
                >
              </td>
              <td v-if="tracksAdds" class="review">
                <template v-if="r.added">
                  <span class="adm-badge mari">Added</span>
                  <p v-if="addedBy(r.added)" class="by">{{ addedBy(r.added) }}</p>
                </template>
                <button
                  v-else
                  type="button"
                  class="adm-btn mari small"
                  :disabled="adding[normalizeEmail(r.email)]"
                  :aria-label="`Mark ${r.email} added to the group`"
                  @click="markAdded(r)"
                >
                  Mark added
                </button>
                <p v-if="!r.guestForm && r.review_status === 'rejected'" class="why">
                  Rejected earlier{{ r.review_reason ? `: ${r.review_reason}` : '' }}
                </p>
              </td>
              <td v-else-if="r.guestForm" class="review">
                <span class="none">–</span>
                <p class="by">
                  {{
                    r.kind === 'guest'
                      ? 'Guests are not reviewed.'
                      : 'Signed up on the event page, so not reviewed.'
                  }}
                </p>
              </td>
              <td v-else class="review">
                <span class="adm-badge" :class="STATUS_TONE[r.review_status]">{{
                  REVIEW_LABEL[r.review_status] ?? 'Pending'
                }}</span>
                <p v-if="r.review_status === 'rejected' && r.review_reason" class="why">
                  {{ r.review_reason }}
                </p>
                <p v-if="r.review_status !== 'pending' && reviewedBy(r)" class="by">
                  {{ reviewedBy(r) }}
                </p>
                <!-- Without the add list it is unknown whether this form is reviewed at all. -->
                <div v-if="!addsFailed" class="adm-chips actions">
                  <button
                    v-if="r.review_status !== 'approved'"
                    type="button"
                    class="adm-btn mari small"
                    :disabled="saving[r.id]"
                    :aria-label="`Approve ${r.email}`"
                    @click="review(r, 'approved')"
                  >
                    Approve
                  </button>
                  <button
                    v-if="r.review_status !== 'rejected'"
                    type="button"
                    class="adm-btn danger small"
                    :disabled="saving[r.id]"
                    :aria-label="`Reject ${r.email}`"
                    @click="askReject(r)"
                  >
                    Reject
                  </button>
                  <button
                    v-if="r.review_status !== 'pending'"
                    type="button"
                    class="adm-btn ghost small"
                    :disabled="saving[r.id]"
                    :aria-label="`Undo review of ${r.email}`"
                    @click="review(r, 'pending')"
                  >
                    Undo
                  </button>
                </div>
              </td>
              <td
                v-for="f in responseFields"
                :key="f.identity"
                class="answer"
                :data-label="f.label"
              >
                <ul v-if="isFileColumn(f) && fileIdsOf(r, f).length" class="files">
                  <li v-for="(id, n) in fileIdsOf(r, f)" :key="id">
                    <button
                      v-if="thumbs[id]?.state === 'ready' && thumbs[id].type.startsWith('image/')"
                      type="button"
                      class="thumb"
                      :aria-label="`Open ${f.label} photo ${n + 1}`"
                      @click="viewPhoto(id, `${f.label} photo ${n + 1}`)"
                    >
                      <img :src="thumbs[id].url" alt="" />
                    </button>
                    <button
                      v-else-if="thumbs[id]?.state === 'ready'"
                      type="button"
                      class="file-chip"
                      @click="openPdf(id)"
                    >
                      PDF {{ n + 1 }}, open
                    </button>
                    <span v-else-if="thumbs[id]?.state === 'error'" class="file-err"
                      >Couldn't load file</span
                    >
                    <span v-else-if="!photoIdsOf(r, f).has(id)" class="file-wait"
                      >File {{ n + 1 }}</span
                    >
                    <span v-else class="file-wait">Loading…</span>
                    <a
                      class="file-link"
                      :href="formFileLink(id)"
                      target="_blank"
                      rel="noopener noreferrer"
                      >Open<span class="visually-hidden"> {{ f.label }} file {{ n + 1 }}</span></a
                    >
                  </li>
                </ul>
                <span v-else-if="isFileColumn(f) || answerText(r, f) === '–'" class="none">–</span>
                <template v-else>{{ answerText(r, f) }}</template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <!-- The live region stays mounted so the toast is announced when it appears. -->
      <div class="add-toast-slot" role="status">
        <div v-if="undoable" :key="undoable.email" class="add-toast">
          <span>{{ undoable.label }} marked as added to the group.</span>
          <button
            type="button"
            class="adm-btn ghost small"
            :disabled="undoable.busy"
            @click="undoAdd"
          >
            Undo
          </button>
        </div>
      </div>
    </AdminDialog>

    <AdminDialog
      v-if="rejecting"
      ref="rejectDlg"
      :title="`Reject #${rejecting.serial}`"
      @close="rejecting = null"
    >
      <form :id="rejectId" class="reject" @submit.prevent="confirmReject">
        <p class="adm-note">
          The student sees this reason on their Lounge and can correct their answers and apply
          again.
        </p>
        <div class="adm-chips" role="group" aria-label="Common rejection reasons">
          <button
            v-for="reason in rejectPresets"
            :key="reason"
            type="button"
            class="adm-chip"
            :class="{ on: rejectReason === reason }"
            :aria-pressed="rejectReason === reason"
            @click="rejectReason = reason"
          >
            {{ reason }}
          </button>
        </div>
        <label class="adm-field">
          <span>Reason</span>
          <textarea
            v-model="rejectReason"
            class="adm-input"
            required
            :maxlength="REVIEW_REASON_MAX"
            rows="3"
          />
          <small>{{ rejectReason.length }} / {{ REVIEW_REASON_MAX }}</small>
        </label>
        <p v-if="rejectError" class="adm-msg err" role="alert">{{ rejectError }}</p>
      </form>
      <template #footer>
        <button type="button" class="adm-btn ghost" @click="rejectDlg?.close()">Cancel</button>
        <button
          type="submit"
          class="adm-btn danger"
          :form="rejectId"
          :disabled="!rejectReason.trim() || saving[rejecting.id]"
        >
          Reject response
        </button>
      </template>
    </AdminDialog>

    <AdminDialog v-if="viewing" wide :title="viewing.label" @close="viewing = null">
      <img :src="viewing.url" :alt="viewing.label" class="viewer-img" />
    </AdminDialog>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, useId, watch } from 'vue';
import { useRouter } from 'vue-router';
import { usePhone } from '../../lib/media.js';
import { toast } from '../../lib/store.js';
import AdminDialog from './AdminDialog.vue';
import AdminFilters from './AdminFilters.vue';
import AdminMore from './AdminMore.vue';
import AdminSelect from './AdminSelect.vue';
import AdminCohortSelect from './AdminCohortSelect.vue';
import AdminOptionList from './AdminOptionList.vue';
import { formAudienceSummary, formShareTo, isHouseRow } from '../../lib/lounge.js';
import { askConfirm } from '../../lib/admin-confirm.js';
import { decodeFileAnswer, fetchFormFileBlob, uploadFormBanner } from '../../lib/form-files.js';
import {
  auth,
  canShareForms,
  errorText,
  isHead,
  isRc,
  isSuperAdmin,
  isWebOps,
} from '../../lib/auth.js';
import {
  BS_LEVELS,
  FORM_FIELD_TYPES,
  EVENT_DEFAULTS,
  IITM_HOUSES,
  PANBS_DEFAULTS,
  cancelRequest,
  deleteLoungeForm,
  PREFILL_KEYS,
  RECRUITMENT_REJECT_REASONS,
  REJECT_REASONS,
  REVIEW_LABEL,
  REVIEW_REASON_MAX,
  ADD_UNDO_MS,
  canManageEvent,
  isMyHouseDraft,
  downloadCsv,
  exportFormResponses,
  listFormGuests,
  listFormAdds,
  markFormAdded,
  normalizeEmail,
  undoFormAdded,
  fieldKeyFromLabel,
  formFileLink,
  formResponsesToCsv,
  mergeRegistrations,
  getFormDriveFolder,
  getAvailableCohorts,
  listEvents,
  listForms,
  membersOnlyAudience,
  requestFormDelete,
  requestFormPublish,
  reviewFormResponse,
  saveForm,
  saveFormBanner,
  sortResponses,
} from '../../lib/admin.js';
import { PANBS_JOIN_LEAD } from '../../lib/events.js';

const props = defineProps({
  lookups: { type: Object, required: true },
  initialId: { type: String, default: null },
});
const emit = defineEmits(['changed', 'navigate']);

const TYPE_LABEL = {
  text: 'Short text',
  textarea: 'Long text',
  email: 'Email',
  phone: 'Phone number',
  select: 'Dropdown (choose one)',
  checkbox: 'Tick box',
  multiselect: 'Choose many',
};
const PREFILL_LABEL = { name: 'Preferred name', phone: 'Phone number', email: 'Email' };
const TYPE_OPTIONS = FORM_FIELD_TYPES.map((t) => ({ value: t, label: TYPE_LABEL[t] ?? t }));
// Files, headings and page breaks are entries in the same field list as questions.
const BLOCK_KIND = {
  file: 'File upload',
  section: 'Section header',
  page_break: 'Page break',
};
const ACCEPT_OPTIONS = [
  { value: 'any', label: 'Photos or PDF' },
  { value: 'image', label: 'Photos' },
  { value: 'pdf', label: 'PDF' },
];
const PREFILL_OPTIONS = [
  { value: '', label: 'Nothing' },
  ...PREFILL_KEYS.map((p) => ({ value: p, label: PREFILL_LABEL[p] ?? p })),
];
const FORM_KINDS = [
  { value: 'general', label: 'General form' },
  { value: 'group', label: 'Group application' },
  { value: 'recruitment', label: 'Recruitment' },
];
const formKindOptions = computed(() =>
  eventBoundLock.value || form.value?.scope === 'event'
    ? FORM_KINDS.filter((k) => k.value === 'general')
    : FORM_KINDS
);
const KIND_LABEL = { general: 'Form', group: 'Group form', recruitment: 'Recruitment' };
const SORT_ORDERS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
];
const router = useRouter();
const editorId = useId();
const rejectId = useId();
const STATUS_TONE = { pending: '', approved: 'mari', rejected: 'verm' };

const copiedFormId = ref('');
let copyTimer = 0;
const phone = usePhone();
const canShare = (f) => canShareForms.value && f.published_at && !f.archived_at;
// On a phone the row's More menu holds Copy link, unless the row has no menu.
const hasMenu = (f) => !f.pending_request_mine && f.can_manage !== false;
async function copyFormLink(f) {
  clearTimeout(copyTimer);
  const url = new URL(router.resolve(formShareTo(f)).href, location.href).href;
  try {
    await navigator.clipboard.writeText(url);
    copiedFormId.value = f.id;
    copyTimer = setTimeout(() => (copiedFormId.value = ''), 1800);
    if (phone.value) toast('Link copied');
  } catch {
    notice.value = `Copy link: ${url}`;
  }
}

const standaloneKind = computed(
  () => form.value?.form_kind === 'recruitment' || form.value?.form_kind === 'group'
);
const kindHint = computed(() => {
  const kind = form.value?.form_kind;
  if (kind === 'group') return 'Shows as a boat under Your WhatsApp groups on Lounge Home.';
  if (kind === 'recruitment') {
    return approvalScope.value
      ? 'Shows in the Lounge Recruitment section. You approve or reject every application; a Super Admin approves publishing before it opens.'
      : 'Shows in the Lounge Recruitment section. You approve or reject every application.';
  }
  return 'Not listed in the Lounge. Members reach it only through its link or an event.';
});
const scopeOptions = computed(() =>
  [
    (isSuperAdmin.value || isWebOps.value) && {
      value: 'house',
      label: 'House (all Sundarbans members)',
    },
    (isSuperAdmin.value || isRc.value) && { value: 'region', label: 'Region' },
    (isSuperAdmin.value || isHead.value) && { value: 'community', label: 'Community' },
    (!standaloneKind.value || eventBoundLock.value) && {
      value: 'event',
      label: 'Bound to an event',
    },
  ].filter(Boolean)
);
const rejectPresets = computed(() =>
  responsesFor.value?.form_kind === 'recruitment' ? RECRUITMENT_REJECT_REASONS : REJECT_REASONS
);
const forms = ref([]);
const events = ref([]);
const cohorts = ref(null);
const loading = ref(false);
const busy = ref(false);
const error = ref('');
const notice = ref('');
const form = ref(null);
const openedFromEvent = ref(null);
const formError = ref('');
const eventCopyLock = computed(() => form.value?.scope === 'event' && !!form.value?.event_id);
const pendingFormNote = computed(() => {
  if (!form.value?.pending_request_id) return '';
  if (form.value.pending_request_type === 'form_delete') {
    return isSuperAdmin.value
      ? 'An organizer asked to remove this form. Approve or reject it in Requests.'
      : 'Waiting for a Super Admin to remove it. Cancel the request to edit it.';
  }
  return isSuperAdmin.value
    ? 'A Head asked to publish this form. Approve or reject it in Requests.'
    : 'Waiting for a Super Admin to publish it. Cancel the request to edit it.';
});
const savedForm = computed(() =>
  form.value?.id ? (forms.value.find((row) => row.id === form.value.id) ?? null) : null
);
const eventBoundLock = computed(() => !!openedFromEvent.value || !!savedForm.value?.event_id);
const dlg = ref(null);
const responsesFor = ref(null);
// PANBS guests (spec 007): everyone who registered signed out on the public event page. They are
// listed with the member responses as one list (mergeRegistrations).
const guests = ref([]);
const responses = ref([]);
// "Added to group" (forms that hand out a WhatsApp invite): admins tick people off instead of
// reviewing them. `adds` maps a normalised email to its mark; each row carries its mark as `added`.
const tracksAdds = ref(false);
const addsFailed = ref(false);
const adds = ref(new Map());
const rows = computed(() => {
  const list = mergeRegistrations(responses.value, guests.value);
  if (!tracksAdds.value) return list;
  return list.map((r) => ({ ...r, added: adds.value.get(normalizeEmail(r.email)) ?? null }));
});
const addedCount = computed(() => rows.value.filter((r) => r.added).length);
const addedFilter = ref('all');
const adding = reactive({});
// The latest mark this admin made, offered for Undo for ADD_UNDO_MS.
const undoable = ref(null);
let undoTimer = 0;
const takesGuests = computed(
  () =>
    guests.value.length > 0 ||
    !!events.value.find((event) => event.id === responsesFor.value?.event_id)?.panbs
);
const WHO_FILTERS = [
  { value: 'all', label: 'Everyone' },
  { value: 'member', label: 'Members' },
  { value: 'guest', label: 'Guests' },
];
const whoFilter = ref('all');
const whoCounts = computed(() => {
  const counts = { all: rows.value.length, member: 0, guest: 0 };
  for (const r of rows.value) counts[r.kind] += 1;
  return counts;
});
const guestHouse = ref('all');
const ROSTER = '\u0000roster';
const guestRows = computed(() => rows.value.filter((r) => r.kind === 'guest'));
const guestHouses = computed(() => {
  const n = {};
  for (const g of guestRows.value) n[g.house] = (n[g.house] ?? 0) + 1;
  const roster = guestRows.value.filter((g) => g.on_roster).length;
  return [
    { value: 'all', label: `All houses · ${guestRows.value.length}` },
    ...(roster ? [{ value: ROSTER, label: `On Sundarbans roster · ${roster}` }] : []),
    ...Object.keys(n)
      .sort()
      .map((h) => ({ value: h, label: `${h} · ${n[h]}` })),
  ];
});
const inHouse = (g) =>
  guestHouse.value === 'all' ||
  (guestHouse.value === ROSTER ? g.on_roster : g.house === guestHouse.value);
const responseFields = computed(() => formResponsesToCsv(rows.value).fields);
const driveFolder = ref('');
let responseRun = 0;
const respError = ref('');
const respLoading = ref(false);
const statusFilter = ref('all');
const sortOrder = ref('newest');
const saving = reactive({});
const reviewError = ref('');
const refreshNotice = ref('');
const rejecting = ref(null);
const rejectReason = ref('');
const rejectError = ref('');
const rejectDlg = ref(null);
const bannerInput = ref(null);
const bannerBusy = ref(false);
const bannerError = ref('');
const bannerNotice = ref('');
// Response file previews: one object URL per file id, fetched a few at a time and revoked
// when the review closes.
const thumbs = reactive({});
const thumbQueue = [];
let thumbActive = 0;
let thumbController = new AbortController();
const viewing = ref(null);
let fieldN = 0;

const statusOf = (r) => r.review_status ?? 'pending';
// Only Lounge responses are reviewed, so the review filter shows for members (or a form without
// guests) and the house filter for guests. Everyone shows no refinement: neither applies to all.
const whoRows = computed(() =>
  whoFilter.value === 'all' ? rows.value : rows.value.filter((r) => r.kind === whoFilter.value)
);
const showReviewFilter = computed(
  () => !tracksAdds.value && (!takesGuests.value || whoFilter.value === 'member')
);
const groupOptions = computed(() => {
  const added = whoRows.value.filter((r) => r.added).length;
  const waiting = whoRows.value.length - added;
  return [
    { value: 'all', label: `Anyone · ${whoRows.value.length}` },
    {
      value: 'waiting',
      label: `Not added yet · ${waiting}`,
      disabled: !waiting && addedFilter.value !== 'waiting',
    },
    {
      value: 'added',
      label: `Added · ${added}`,
      disabled: !added && addedFilter.value !== 'added',
    },
  ];
});
const showHouseFilter = computed(() => whoFilter.value === 'guest' && guestHouses.value.length > 2);
const EVENT_PAGE = 'event-page';
const reviewOptions = computed(() => {
  const n = { pending: 0, approved: 0, rejected: 0, [EVENT_PAGE]: 0 };
  for (const r of whoRows.value) n[r.guestForm ? EVENT_PAGE : statusOf(r)] += 1;
  // Empty statuses stay listed but disabled, so the list reads the same on every form.
  const option = (value, label) => ({
    value,
    label: `${label} · ${n[value]}`,
    disabled: !n[value] && statusFilter.value !== value,
  });
  return [
    { value: 'all', label: `Any status · ${whoRows.value.length}` },
    option('pending', 'Pending'),
    option('approved', 'Approved'),
    option('rejected', 'Rejected'),
    ...(n[EVENT_PAGE] ? [option(EVENT_PAGE, 'Signed up on event page')] : []),
  ];
});
const matchesFilter = (r) => {
  if (
    tracksAdds.value &&
    addedFilter.value !== 'all' &&
    !!r.added !== (addedFilter.value === 'added')
  )
    return false;
  if (whoFilter.value === 'guest') return inHouse(r);
  if (tracksAdds.value) return true;
  if (statusFilter.value === 'all') return true;
  if (statusFilter.value === EVENT_PAGE) return r.guestForm;
  return !r.guestForm && statusOf(r) === statusFilter.value;
};
function clearFilter() {
  statusFilter.value = 'all';
  guestHouse.value = 'all';
  addedFilter.value = 'all';
}
// Switching who drops the refinement that only made sense for them; "Group" applies to everyone.
function showWho(value) {
  whoFilter.value = value;
  statusFilter.value = 'all';
  guestHouse.value = 'all';
}
// Serials come from the server and never change with the view.
const shownResponses = computed(() =>
  sortResponses(whoRows.value.filter(matchesFilter), sortOrder.value)
);
const memberName = (r) => r.member_full_name || r.member_preferred_name || '';
const addedBy = (mark) =>
  [mark.added_by_name, mark.added_at && day(mark.added_at)].filter(Boolean).join(' · ');
const reviewedBy = (r) =>
  [r.reviewer_name ?? r.reviewer_email, r.reviewed_at && day(r.reviewed_at)]
    .filter(Boolean)
    .join(' · ');

const mine = computed(() => forms.value.filter((f) => isWebOps.value || f.can_manage !== false));
const seesAllScopes = computed(() => isSuperAdmin.value || isWebOps.value);
const FORM_STATUS_FILTERS = [
  { value: 'all', label: 'All statuses' },
  { value: 'open', label: 'Open' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'draft', label: 'Draft' },
  { value: 'pending', label: 'Waiting for approval' },
  { value: 'pending_delete', label: 'Waiting to be removed' },
  { value: 'closed', label: 'Closed' },
  { value: 'archived', label: 'Archived' },
];
const formKindFilters = computed(() => [
  { value: 'all', label: 'All kinds' },
  { value: 'recruitment', label: 'Recruitment' },
  { value: 'group', label: 'Group form' },
  { value: 'event', label: 'Event registration' },
  { value: 'general', label: 'General form' },
]);
const FORM_SCOPE_FILTERS = [
  { value: 'all', label: 'All scopes' },
  { value: 'house', label: 'House' },
  { value: 'region', label: 'Regions' },
  { value: 'community', label: 'Communities' },
  { value: 'event', label: 'Events' },
];
const FORM_SORT_FILTERS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'title', label: 'A–Z' },
];
const formSearchInput = ref(null);
const formQuery = ref('');
const formStatusFilter = ref('all');
const kindFilter = ref('all');
const scopeFilter = ref('all');
const regionFilter = ref(null);
const communityFilter = ref(null);
const formSort = ref('newest');
// What the phone's Filters button counts: only what narrows the list (a region is part of its scope).
const formFilterCount = computed(
  () =>
    (formStatusFilter.value !== 'all') +
    (kindFilter.value !== 'all') +
    (scopeFilter.value !== 'all')
);
const hasFormFilters = computed(
  () =>
    !!formQuery.value ||
    formStatusFilter.value !== 'all' ||
    kindFilter.value !== 'all' ||
    scopeFilter.value !== 'all' ||
    regionFilter.value !== null ||
    communityFilter.value !== null ||
    formSort.value !== 'newest'
);
function onFormScopeFilter() {
  if (scopeFilter.value !== 'region') regionFilter.value = null;
  if (scopeFilter.value !== 'community') communityFilter.value = null;
}
function clearFormFilters() {
  formQuery.value = '';
  formStatusFilter.value = 'all';
  kindFilter.value = 'all';
  scopeFilter.value = 'all';
  regionFilter.value = null;
  communityFilter.value = null;
  formSort.value = 'newest';
  nextTick(() => formSearchInput.value?.focus());
}
const formRowStatus = (f) => {
  if (f.pending_request_type === 'form_delete') return 'pending_delete';
  if (f.pending_request_id) return 'pending';
  if (f.archived_at) return 'archived';
  return formStatus(f);
};
const filteredForms = computed(() => {
  const q = formQuery.value.toLowerCase();
  const list = mine.value.filter((f) => {
    if (formStatusFilter.value !== 'all' && formRowStatus(f) !== formStatusFilter.value)
      return false;
    if (kindFilter.value !== 'all') {
      if (kindFilter.value === 'event' && !f.event_id) return false;
      if (kindFilter.value === 'recruitment' && f.form_kind !== 'recruitment') return false;
      if (kindFilter.value === 'group' && f.form_kind !== 'group') return false;
      if (
        kindFilter.value === 'general' &&
        (f.event_id || (f.form_kind && f.form_kind !== 'general'))
      )
        return false;
    }
    if (seesAllScopes.value && scopeFilter.value !== 'all') {
      if (scopeFilter.value === 'house' && (f.event_id || f.region_id || f.community_id))
        return false;
      if (scopeFilter.value === 'event' && !f.event_id) return false;
      if (scopeFilter.value === 'region') {
        if (!f.region_id) return false;
        if (regionFilter.value !== null && f.region_id !== regionFilter.value) return false;
      }
      if (scopeFilter.value === 'community') {
        if (!f.community_id) return false;
        if (communityFilter.value !== null && f.community_id !== communityFilter.value)
          return false;
      }
    }
    if (q) {
      const hay = [
        f.title,
        f.group_label,
        f.group_purpose,
        f.description,
        scopeOf(f),
        KIND_LABEL[f.form_kind] || f.form_kind,
        f.id,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  if (formSort.value === 'title') {
    return [...list].sort(
      (a, b) =>
        (a.title || '').localeCompare(b.title || '') || (a.id || '').localeCompare(b.id || '')
    );
  }
  if (formSort.value === 'oldest') {
    return [...list].sort(
      (a, b) =>
        new Date(a.created_at || 0) - new Date(b.created_at || 0) ||
        (a.id || '').localeCompare(b.id || '')
    );
  }
  return list;
});
// A Super Admin publishes Head and Co-Head forms (community forms and forms on a community event)
// and every Web Ops form.
const approvalScope = computed(
  () =>
    !isSuperAdmin.value &&
    (isWebOps.value ||
      form.value?.scope === 'community' ||
      (form.value?.scope === 'event' &&
        events.value.find((e) => e.id === form.value.event_id)?.community_id != null))
);
const bindableEvents = computed(() =>
  events.value.filter(
    (event) =>
      canManageEvent(event) &&
      event.entry_mode !== 'open' &&
      !event.archive &&
      !event.cancelled_at &&
      // Web Ops binds forms to their own drafts; approving the event publishes the form.
      (event.published_at || (isWebOps.value && isMyHouseDraft(event))) &&
      event.ends_at &&
      new Date(event.ends_at) > new Date()
  )
);
const eventOptions = computed(() => {
  const eligible = bindableEvents.value;
  const selected = events.value.find((event) => event.id === form.value?.event_id);
  if (
    selected &&
    canManageEvent(selected) &&
    selected.entry_mode !== 'open' &&
    !eligible.some((event) => event.id === selected.id)
  ) {
    return [selected, ...eligible];
  }
  return eligible;
});
const eventStatus = (event) => {
  if (!event.published_at) return 'draft';
  if (event.cancelled_at) return 'cancelled';
  if (event.archive) return 'archive';
  if (event.ends_at && new Date(event.ends_at) <= new Date()) return 'past';
  return 'upcoming';
};
const eventSelectOptions = computed(() =>
  eventOptions.value.map((e) => ({ value: e.id, label: `${e.name} · ${eventStatus(e)}` }))
);
const communityName = (id) => props.lookups.communities.find((c) => c.id === id)?.name ?? '';
const regionName = (id) => props.lookups.regions.find((r) => r.id === id)?.name ?? '';
const eventName = (id) => events.value.find((e) => e.id === id)?.name ?? '';
const scopeOf = (f) => {
  if (f.event_id) {
    const name = eventName(f.event_id);
    return name ? `Event · ${name}` : 'Event form';
  }
  if (f.community_id)
    return `${communityName(f.community_id)} community · ${membersOnlyAudience(props.lookups, f.community_id) ? 'members only' : 'all Sundarbans members'}`;
  if (f.region_id) return regionName(f.region_id) || 'Region';
  return 'All Sundarbans members';
};
// Who manages a form (edits it, reviews its responses) is its placement; who can open it follows.
const audience = computed(() =>
  formAudienceSummary({
    scope: form.value?.scope,
    kind: form.value?.form_kind,
    community: props.lookups.communities.find((c) => c.id === form.value?.community_id),
    region: regionName(form.value?.region_id),
    cohorts: form.value?.audience_cohorts,
  })
);
const placementOf = (f) =>
  f.event_id ? 'event' : f.community_id ? 'community' : f.region_id ? 'region' : 'house';
const ownerLabel = (scope, f) =>
  scope === 'community'
    ? `the ${communityName(f.community_id) || 'chosen'} community`
    : scope === 'region'
      ? `the ${regionName(f.region_id) || 'chosen'} region`
      : scope === 'event'
        ? 'its event'
        : 'the house';
// A Super Admin moving a saved form to another owner: the old owner's admins lose it.
const ownershipChange = computed(() => {
  const f = form.value;
  const saved = isSuperAdmin.value && f?.id ? forms.value.find((row) => row.id === f.id) : null;
  if (!saved) return '';
  const before = placementOf(saved);
  if (
    f.scope === before &&
    (before !== 'community' || f.community_id === saved.community_id) &&
    (before !== 'region' || f.region_id === saved.region_id)
  )
    return '';
  const managers = {
    community: `${communityName(saved.community_id) || 'The old'} community Heads and Co-Heads`,
    region: `${regionName(saved.region_id) || 'The old region’s'} Regional Coordinators`,
    event: 'The event’s organizers',
  }[before];
  return `This moves the form from ${ownerLabel(before, saved)} to ${ownerLabel(f.scope, f)}. ${
    managers
      ? `${managers} will lose access to edit it and review its responses.`
      : 'The new owner’s admins will be able to edit it and review its responses.'
  } Forms that already have responses keep their original placement.`;
});
const formStatus = (f) => {
  const now = Date.now();
  if (!f.published_at) return 'draft';
  if (f.is_open === false || (f.closes_at && new Date(f.closes_at).getTime() <= now)) {
    return 'closed';
  }
  if (new Date(f.published_at).getTime() > now) return 'scheduled';
  if (f.opens_at && new Date(f.opens_at).getTime() > now) return 'scheduled';
  return 'open';
};
const day = (iso) =>
  iso
    ? new Date(iso).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
      })
    : '–';
const toLocal = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const fromLocal = (v) => (v ? new Date(v).toISOString() : null);
const isChoice = (field) => field.type === 'select' || field.type === 'multiselect';
const isQuestion = (field) => !['file', 'section', 'page_break'].includes(field.type);
// An event-bound form shows the event's default questions as its first rows: PAN BS events
// add the house row (spec 007), every other event gets name, email, phone and level.
const formEvent = computed(() =>
  form.value?.scope === 'event'
    ? events.value.find((event) => event.id === form.value.event_id)
    : null
);
const isPanbsForm = computed(() => !!formEvent.value?.panbs);
// The server sets this closing time on every save; the editor only shows it.
const panbsCloses = computed(() =>
  isPanbsForm.value && formEvent.value.starts_at
    ? new Date(Date.parse(formEvent.value.starts_at) - PANBS_JOIN_LEAD).toISOString()
    : null
);
const blockKind = (field) =>
  field.fixed
    ? isPanbsForm.value
      ? 'PAN BS default'
      : 'Event default'
    : (BLOCK_KIND[field.type] ?? 'Question');
const fixedCount = computed(() => form.value?.fields.filter((f) => f.fixed).length ?? 0);
// Choice questions need at least one option, all different (the server needs one; duplicates
// would make two answers look the same).
const optionsProblem = computed(() => {
  for (const f of form.value?.fields ?? []) {
    if (!isChoice(f) || f.fixed) continue;
    const opts = f.options.map((o) => o.trim().toLowerCase()).filter(Boolean);
    const name = f.label || 'A choice question';
    if (!opts.length) return `${name} needs at least one option.`;
    if (new Set(opts).size !== opts.length) return `${name} has the same option twice.`;
  }
  return '';
});
// Same rules the server enforces. Shown while editing and blocks saving.
const layoutProblem = computed(() => {
  const fields = form.value?.fields ?? [];
  if (fields[0]?.type === 'page_break') {
    return "A page break can't come first. Put a question above it.";
  }
  if (fields.at(-1)?.type === 'page_break') {
    return "A page break can't come last. Add a question after it.";
  }
  const twice = fields.some(
    (f, i) => i > 0 && f.type === 'page_break' && fields[i - 1].type === 'page_break'
  );
  return twice ? 'Two page breaks in a row leave an empty page. Remove one.' : '';
});

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const [all, ev, coh] = await Promise.all([
      listForms(),
      listEvents({ view: 'upcoming' }).catch(() => []),
      getAvailableCohorts(),
    ]);
    const drafts = await listEvents({ view: 'drafts' }).catch(() => []);
    const past = await listEvents({ view: 'past' }).catch(() => []);
    forms.value = all;
    events.value = [...ev, ...drafts, ...past];
    cohorts.value = coh;
  } catch (e) {
    error.value = errorText(e);
  } finally {
    loading.value = false;
  }
}
onMounted(async () => {
  await load();
  const row = forms.value.find((r) => r.id === props.initialId);
  if (row) edit(row);
});

function defaultScope() {
  if (isSuperAdmin.value || isWebOps.value)
    return { scope: 'house', region_id: null, community_id: null, event_id: null };
  if (isRc.value)
    return {
      scope: 'region',
      region_id: auth.dashboard.region_id,
      community_id: null,
      event_id: null,
    };
  return {
    scope: 'community',
    region_id: null,
    community_id: auth.dashboard.community_id,
    event_id: null,
  };
}

function wrapField(f) {
  fieldN += 1;
  return {
    _id: fieldN,
    key: f.key,
    label: f.label,
    type: f.type,
    required: !!f.required,
    prefill: f.prefill || '',
    fixed: f.fixed || '',
    allow_other: !!f.allow_other,
    options: [...(f.options || [])],
    description: f.description || '',
    accept: f.accept || 'any',
    max_files: f.max_files || 1,
  };
}

defineExpose({
  create: () => edit(),
  openRecord: async (id) => {
    await load();
    const row = forms.value.find((r) => r.id === id);
    if (row) edit(row);
  },
  openForEvent: async (event, formId) => {
    openedFromEvent.value = event.id;
    await load();
    const existing =
      forms.value.find((row) => row.id === formId) ||
      forms.value.find((row) => row.event_id === event.id);
    if (existing) {
      edit(existing);
      return;
    }
    edit();
    form.value.title = event.name || '';
    form.value.description = event.description || '';
    form.value.scope = 'event';
    form.value.event_id = event.id;
    form.value.region_id = null;
    form.value.community_id = null;
    form.value.joins_community = false;
  },
});

function edit(f) {
  // Web Ops lists every form but edits only their own drafts.
  if (isWebOps.value && f && !f.can_manage) return;
  formError.value = '';
  bannerError.value = '';
  bannerNotice.value = '';
  if (f) {
    form.value = {
      ...f,
      description: f.description ?? '',
      banner_alt: f.banner_alt ?? '',
      invite_url: '',
      remove_invite: false,
      audience_cohorts: f.audience_cohorts ?? [],
      form_kind: f.form_kind || 'general',
      group_label: f.group_label || '',
      group_purpose: f.group_purpose || '',
      is_open: f.is_open !== false,
      joins_community: !!f.joins_community,
      opens: toLocal(f.opens_at),
      closes: toLocal(f.closes_at),
      scope: f.event_id ? 'event' : f.community_id ? 'community' : f.region_id ? 'region' : 'house',
      fields: (f.fields || []).map(wrapField),
    };
  } else {
    form.value = {
      title: '',
      description: '',
      banner_url: null,
      banner_alt: '',
      form_kind: 'general',
      group_label: '',
      group_purpose: '',
      invite_url: '',
      remove_invite: false,
      is_open: true,
      joins_community: false,
      audience_cohorts: [],
      opens: '',
      closes: '',
      fields: [],
      ...defaultScope(),
    };
  }
}

watch(
  () => form.value?.form_kind,
  (kind) => {
    if (!form.value) return;
    if (kind === 'recruitment') form.value.joins_community = false;
    if (
      (kind === 'recruitment' || kind === 'group') &&
      form.value.scope === 'event' &&
      !eventBoundLock.value
    ) {
      Object.assign(form.value, defaultScope());
      onScope();
    }
  }
);

watch(
  () => form.value?.event_id,
  (id) => {
    if (!form.value || form.value.id || form.value.scope !== 'event' || !id) return;
    const event = events.value.find((row) => row.id === id);
    if (!event) return;
    if (!form.value.title) form.value.title = event.name || '';
    if (!form.value.description) form.value.description = event.description || '';
  }
);

// Put the event's defaults at the top of an event form, reusing questions that already take the
// name, email or phone. A non-PAN BS event drops the house row; leaving events entirely turns the
// defaults into ordinary questions. An older non-PAN BS event form that never had defaults keeps
// its questions as they are, so opening it does not reshuffle what students already answered.
watch(
  () => [form.value, formEvent.value, isPanbsForm.value],
  ([f, event, panbs]) => {
    if (!f) return;
    // Event list failed to load: leave the rows alone rather than drop the form's defaults.
    if (f.scope === 'event' && f.event_id && !event) return;
    if (!panbs) f.fields = f.fields.filter((x) => !isHouseRow(x));
    if (!event) {
      for (const x of f.fields) x.fixed = '';
      return;
    }
    if (!panbs && f.id && f.fields.length && !f.fields.some((x) => x.fixed)) return;
    const rest = [...f.fields];
    const top = (panbs ? PANBS_DEFAULTS : EVENT_DEFAULTS).map((d) => {
      const take = (pred) => {
        const i = rest.findIndex(pred);
        return i < 0 ? null : rest.splice(i, 1)[0];
      };
      const row =
        take((x) => x.fixed === d.fixed) ||
        (d.prefill && take((x) => x.prefill === d.prefill)) ||
        // The server allows one phone question per form.
        (d.fixed === 'phone' && take((x) => x.type === 'phone')) ||
        // Earlier PAN BS forms asked level as an ordinary dropdown keyed `level`.
        (d.fixed === 'level' && take((x) => x.key === 'level' && x.type === 'select'));
      if (row)
        return Object.assign(row, { fixed: d.fixed, type: d.type, prefill: d.prefill || '' });
      return wrapField(d);
    });
    for (const row of top) {
      const used = [...top, ...rest].filter((x) => x !== row).map((x) => x.key);
      if (used.includes(row.key)) row.key = fieldKeyFromLabel(row.key, used);
    }
    f.fields = [...top, ...rest];
  },
  { immediate: true }
);

function onEditorClose() {
  form.value = null;
  if (openedFromEvent.value) {
    const id = openedFromEvent.value;
    openedFromEvent.value = null;
    emit('navigate', 'events', id);
  }
}

function onScope() {
  if (form.value.scope === 'house') {
    form.value.region_id = form.value.community_id = form.value.event_id = null;
  } else if (form.value.scope === 'region') {
    form.value.community_id = form.value.event_id = null;
    form.value.region_id = isRc.value
      ? auth.dashboard.region_id
      : (form.value.region_id ?? props.lookups.regions[0]?.id);
  } else if (form.value.scope === 'community') {
    form.value.region_id = form.value.event_id = null;
    form.value.community_id = isHead.value
      ? auth.dashboard.community_id
      : (form.value.community_id ?? props.lookups.communities[0]?.id);
  } else {
    form.value.region_id = form.value.community_id = null;
    const eligible = bindableEvents.value;
    const current = eligible.find((event) => event.id === form.value.event_id);
    form.value.event_id = current?.id ?? eligible[0]?.id ?? null;
  }
}

const pageBreakCount = () => form.value.fields.filter((f) => f.type === 'page_break').length;
function addBlock(type) {
  const n = form.value.fields.length + 1;
  // A new page break starts page N: the breaks so far plus two.
  const label = type === 'page_break' ? `Page ${pageBreakCount() + 2}` : '';
  const base = { text: 'field', file: 'field', section: 'section', page_break: 'page' }[type];
  form.value.fields.push(
    wrapField({
      key: fieldKeyFromLabel(
        `${base} ${n}`,
        form.value.fields.map((x) => x.key)
      ),
      label,
      type,
      required: false,
    })
  );
}
function syncKey(field, i) {
  if (!field.key || /^(field|section|page)_?\d*$/.test(field.key) || field.key === 'field') {
    field.key = fieldKeyFromLabel(
      field.label,
      form.value.fields.filter((_, j) => j !== i).map((x) => x.key)
    );
  }
}
function move(i, dir) {
  const j = i + dir;
  const fields = form.value.fields;
  const tmp = fields[i];
  fields[i] = fields[j];
  fields[j] = tmp;
}

function fieldPayload(field, pageNo) {
  const row = {
    key: field.key,
    // The page name is optional in the builder; the shared validator still needs a label.
    label: field.type === 'page_break' && !field.label ? `Page ${pageNo}` : field.label,
    type: field.type,
    required: !!field.required,
  };
  if (field.description) row.description = field.description;
  if (field.type === 'file') {
    row.accept = field.accept || 'any';
    row.max_files = Math.min(Math.max(Number(field.max_files) || 1, 1), 10);
  }
  if (field.prefill) row.prefill = field.prefill;
  if (field.type === 'select' || field.type === 'multiselect') {
    row.options = field.options.map((s) => s.trim()).filter(Boolean);
    if (field.allow_other) row.allow_other = true;
  }
  if (field.fixed) {
    row.fixed = field.fixed;
    // The pop-up always asks name, email and house; the house row holds no answer.
    row.required = field.fixed === 'phone' ? !!field.required : field.fixed !== 'house';
    if (field.fixed === 'house') row.options = IITM_HOUSES;
    if (field.fixed === 'level') row.options = BS_LEVELS;
  }
  return row;
}

async function save(mode) {
  formError.value = '';
  if (layoutProblem.value || optionsProblem.value) {
    formError.value = layoutProblem.value || optionsProblem.value;
    return;
  }
  const closesAt = panbsCloses.value || fromLocal(form.value.closes);
  if (form.value.opens && closesAt && closesAt <= fromLocal(form.value.opens)) {
    formError.value = 'Closing time must be after opening time.';
    return;
  }
  if (form.value.scope === 'event') {
    const bound = events.value.find((event) => event.id === form.value.event_id);
    if (!form.value.event_id || bound?.entry_mode === 'open') {
      formError.value = bindableEvents.value.length
        ? 'Choose an event that takes a registration form.'
        : 'Open sessions do not take a form.';
      return;
    }
  }
  if (ownershipChange.value) {
    const yes = await askConfirm({
      title: 'Change who manages this form?',
      message: ownershipChange.value,
      confirmLabel: 'Change owner and save',
      danger: true,
    });
    if (!yes) return;
  }
  busy.value = true;
  try {
    const published_at =
      mode === 'publish'
        ? new Date().toISOString()
        : mode === 'unpublish'
          ? null
          : form.value.published_at || null;
    const isRecruitment = form.value.form_kind === 'recruitment';
    const hasCardCopy = form.value.form_kind === 'group' || isRecruitment;
    const payload = {
      id: form.value.id,
      title: form.value.title,
      description: form.value.description || null,
      // A page break opens the next page: the first one starts page 2.
      fields: form.value.fields.map((field, i, all) =>
        fieldPayload(field, all.slice(0, i + 1).filter((x) => x.type === 'page_break').length + 1)
      ),
      region_id: form.value.scope === 'region' ? form.value.region_id : null,
      community_id: form.value.scope === 'community' ? form.value.community_id : null,
      event_id: form.value.scope === 'event' ? form.value.event_id : null,
      joins_community:
        !isRecruitment && form.value.scope === 'community' && !!form.value.joins_community,
      is_open: !!form.value.is_open,
      published_at,
      opens_at: fromLocal(form.value.opens),
      closes_at: closesAt,
      audience_cohorts: form.value.audience_cohorts ?? [],
      form_kind: form.value.form_kind || 'general',
      group_label: hasCardCopy ? form.value.group_label || null : null,
      group_purpose: hasCardCopy ? form.value.group_purpose || null : null,
      archived_at: form.value.archived_at || null,
      source_url: form.value.source_url || null,
    };
    const oldAlt = forms.value.find((row) => row.id === form.value.id)?.banner_alt || '';
    if ((form.value.banner_alt || '') !== oldAlt)
      payload.banner_alt = form.value.banner_alt || null;
    if (form.value.remove_invite) payload.invite_url = null;
    else if (form.value.invite_url) payload.invite_url = form.value.invite_url;
    if (mode === 'publish' && approvalScope.value) {
      let id = form.value.id;
      if (!form.value.pending_request_id) {
        id = await saveForm({ ...payload, published_at: null });
        form.value.id = id;
      }
      await requestFormPublish(id);
      notice.value = 'Sent to a Super Admin. The form opens once they approve it.';
    } else {
      await saveForm(payload);
      notice.value = mode === 'publish' ? 'Published.' : 'Saved.';
    }
    emit('changed');
    if (openedFromEvent.value) {
      const id = openedFromEvent.value;
      openedFromEvent.value = null;
      form.value = null;
      emit('navigate', 'events', id);
      return;
    }
    dlg.value?.close();
    await load();
  } catch (e) {
    if (mode === 'publish' && approvalScope.value && form.value?.id) {
      try {
        await load();
        const refreshed = forms.value.find((row) => row.id === form.value.id);
        if (refreshed?.pending_request_id) {
          form.value.pending_request_id = refreshed.pending_request_id;
          form.value.pending_request_mine = refreshed.pending_request_mine;
          form.value.pending_request_type = refreshed.pending_request_type;
        }
      } catch {
        /* Keep surfacing the original error if refresh fails. */
      }
    }
    const m = e?.message ?? '';
    formError.value = /Open sessions do not take a registration form/.test(m)
      ? 'Open sessions do not take a registration form.'
      : errorText(e);
  } finally {
    busy.value = false;
  }
}

async function archive(f) {
  const archived_at = f.archived_at ? null : new Date().toISOString();
  busy.value = true;
  error.value = '';
  try {
    await saveForm({ ...f, archived_at });
    notice.value = archived_at ? 'Archived. Existing responses remain available.' : 'Restored.';
    await load();
    emit('changed');
  } catch (e) {
    error.value = errorText(e);
  } finally {
    busy.value = false;
  }
}

async function cancelPending(f) {
  busy.value = true;
  error.value = '';
  try {
    await cancelRequest(f.pending_request_id);
    notice.value =
      f.pending_request_type === 'form_delete'
        ? 'Request cancelled.'
        : 'Request cancelled. The form is a draft you can edit again.';
    await load();
    emit('changed');
  } catch (e) {
    error.value = errorText(e);
  } finally {
    busy.value = false;
  }
}

function removeConfirmCopy(f) {
  return f.event_id
    ? 'This deletes the form and every response forever. The event can then be set to No form.'
    : 'This deletes the form and every response forever.';
}

async function removeForm(f) {
  const yes = await askConfirm({
    title: `Remove “${f.title}”?`,
    message: removeConfirmCopy(f),
    confirmLabel: 'Remove form',
    danger: true,
  });
  if (!yes) return;
  busy.value = true;
  error.value = '';
  formError.value = '';
  try {
    await deleteLoungeForm(f.id);
    notice.value = 'Form removed.';
    if (form.value?.id === f.id) {
      form.value = null;
      dlg.value?.close();
    }
    await load();
    emit('changed');
  } catch (e) {
    const text = errorText(e);
    if (form.value) formError.value = text;
    else error.value = text;
  } finally {
    busy.value = false;
  }
}

async function askRemoveForm(f) {
  const yes = await askConfirm({
    title: `Ask Super Admin to remove “${f.title}”?`,
    message: 'A Super Admin has to delete it. That cannot be undone after they approve.',
    confirmLabel: 'Ask Super Admin',
    danger: true,
  });
  if (!yes) return;
  busy.value = true;
  error.value = '';
  formError.value = '';
  try {
    await requestFormDelete(f.id);
    notice.value = 'Sent to a Super Admin.';
    await load();
    if (form.value?.id === f.id) {
      const updated = forms.value.find((row) => row.id === f.id);
      if (updated) Object.assign(form.value, updated);
    }
    emit('changed');
  } catch (e) {
    const text = errorText(e);
    if (form.value) formError.value = text;
    else error.value = text;
  } finally {
    busy.value = false;
  }
}

function capturedField(row, field) {
  return (row.field_schema || []).find(
    (item) => JSON.stringify([item.key, item.label || item.key, item.type || '']) === field.identity
  );
}
function answerText(row, field) {
  const captured = capturedField(row, field);
  if (!captured) return '–';
  const value = row.answers?.[captured.key];
  if (Array.isArray(value)) return value.join('; ');
  if (value == null || value === '') return '–';
  return String(value);
}

const isFileColumn = (field) => field.type === 'file';
function fileIdsOf(row, field) {
  if (!isFileColumn(field)) return [];
  const captured = capturedField(row, field);
  const value = captured ? row.answers?.[captured.key] : null;
  return decodeFileAnswer(value).map(({ file_id }) => file_id);
}
// Only photos preview inline; PDFs (up to 10 MB each) load when an admin opens them.
function photoIdsOf(row, field) {
  if (!isFileColumn(field)) return new Set();
  const captured = capturedField(row, field);
  const value = captured ? row.answers?.[captured.key] : null;
  return new Set(
    decodeFileAnswer(value)
      .filter(({ mime }) => typeof mime === 'string' && mime.startsWith('image/'))
      .map(({ file_id }) => file_id)
  );
}
const isPreviewable = (type) => type.startsWith('image/') || type === 'application/pdf';
function ensureThumb(id) {
  if (thumbs[id]) return;
  thumbs[id] = { state: 'loading', url: '', type: '' };
  thumbQueue.push(id);
  pumpThumbs();
}
function pumpThumbs() {
  while (thumbActive < 3 && thumbQueue.length) {
    const id = thumbQueue.shift();
    const { signal } = thumbController;
    thumbActive += 1;
    fetchFormFileBlob(id, signal)
      .then((blob) => {
        if (signal.aborted) return;
        if (!isPreviewable(blob.type || '')) throw new Error('unsupported');
        thumbs[id] = { state: 'ready', url: URL.createObjectURL(blob), type: blob.type };
      })
      .catch(() => {
        if (!signal.aborted) thumbs[id] = { state: 'error', url: '', type: '' };
      })
      .finally(() => {
        if (signal.aborted) return;
        thumbActive -= 1;
        pumpThumbs();
      });
  }
}
watch([shownResponses, responseFields, respLoading], ([rows, fields, loading]) => {
  if (!responsesFor.value || loading) return;
  const visibleIds = new Set();
  for (const row of rows) {
    for (const field of fields) {
      for (const id of photoIdsOf(row, field)) visibleIds.add(id);
    }
  }
  for (let i = thumbQueue.length - 1; i >= 0; i--) {
    const id = thumbQueue[i];
    if (visibleIds.has(id)) continue;
    thumbQueue.splice(i, 1);
    delete thumbs[id];
  }
  for (const id of visibleIds) ensureThumb(id);
});
// Drops in-flight loads (their blobs are discarded on arrival) and revokes shown previews.
function releaseThumbs() {
  thumbController.abort();
  thumbController = new AbortController();
  thumbActive = 0;
  thumbQueue.length = 0;
  for (const id of Object.keys(thumbs)) {
    if (thumbs[id].url) URL.revokeObjectURL(thumbs[id].url);
    delete thumbs[id];
  }
  viewing.value = null;
}
function closeResponses() {
  responseRun++;
  dropUndo();
  releaseThumbs();
  responsesFor.value = null;
}
function viewPhoto(id, label) {
  viewing.value = { url: thumbs[id].url, label };
}
// Opened from the click itself, so the browser allows the new tab.
function openPdf(id) {
  window.open(thumbs[id]?.url, '_blank', 'noopener');
}
onBeforeUnmount(closeResponses);

async function openResponses(f) {
  const run = ++responseRun;
  releaseThumbs();
  responsesFor.value = f;
  responses.value = [];
  driveFolder.value = '';
  respError.value = '';
  if (isSuperAdmin.value && f.has_files) {
    getFormDriveFolder(f.id)
      .then((id) => {
        if (run === responseRun) driveFolder.value = id;
      })
      .catch((err) => {
        if (run === responseRun) respError.value = errorText(err);
      });
  }
  guests.value = [];
  tracksAdds.value = false;
  addsFailed.value = false;
  adds.value = new Map();
  addedFilter.value = 'all';
  dropUndo();
  whoFilter.value = 'all';
  guestHouse.value = 'all';
  reviewError.value = '';
  refreshNotice.value = '';
  statusFilter.value = 'all';
  sortOrder.value = 'newest';
  respLoading.value = true;
  try {
    const [rows, guestRows, added] = await Promise.all([
      exportFormResponses(f.id),
      // A failed guest load must not look like a form nobody registered for as a guest.
      listFormGuests(f.id).catch((err) => {
        if (run === responseRun) respError.value = `Couldn't load guests: ${errorText(err)}`;
        return [];
      }),
      listFormAdds(f.id).catch((err) => {
        if (run === responseRun) {
          respError.value = `Couldn't load who has been added: ${errorText(err)}`;
          addsFailed.value = true;
        }
        return { tracks: false, adds: [] };
      }),
    ]);
    if (run !== responseRun) return;
    responses.value = rows;
    guests.value = guestRows ?? [];
    tracksAdds.value = added.tracks;
    adds.value = new Map(added.adds.map((a) => [normalizeEmail(a.email), a]));
  } catch (e) {
    if (run === responseRun) respError.value = errorText(e);
  } finally {
    if (run === responseRun) respLoading.value = false;
  }
}

async function changeBanner(file) {
  const draft = form.value;
  const formId = draft?.id;
  if (!formId || bannerBusy.value) return;
  const alt = draft.banner_alt || null;
  bannerBusy.value = true;
  bannerError.value = '';
  bannerNotice.value = '';
  try {
    const url = file ? await uploadFormBanner(formId, file) : null;
    await saveFormBanner(formId, url, alt);
    const stored = forms.value.find((row) => row.id === formId);
    if (stored) {
      stored.banner_url = url;
      if (file) stored.banner_alt = alt;
    }
    if (form.value === draft) {
      draft.banner_url = url;
      bannerNotice.value = file ? 'Banner saved.' : 'Banner removed.';
    }
    emit('changed');
  } catch (err) {
    if (form.value === draft) bannerError.value = errorText(err);
  } finally {
    bannerBusy.value = false;
  }
}

function onBannerPick(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (file) changeBanner(file);
}

function removeBanner() {
  return changeBanner(null);
}

function askReject(r) {
  rejecting.value = r;
  rejectReason.value = '';
  rejectError.value = '';
}

// Re-reads the list so reviewer and time come from the database. Returns false when that fails.
async function refreshResponses(formId, run) {
  try {
    const rows = await exportFormResponses(formId);
    if (run === responseRun) responses.value = rows;
    return true;
  } catch {
    return false;
  }
}

// The decision is saved once the RPC succeeds: patch the row from its result so the table is right
// at once, then refresh in the background. A failed refresh is a notice, never a failed review.
async function review(r, status, reason = null) {
  if (saving[r.id]) return false;
  saving[r.id] = true;
  reviewError.value = '';
  refreshNotice.value = '';
  const formId = responsesFor.value?.id;
  const run = responseRun;
  try {
    const saved = await reviewFormResponse(
      r.id,
      status,
      r.resubmitted_at ?? r.submitted_at,
      reason
    );
    if (run === responseRun && responsesFor.value?.id === formId) {
      const pending = saved.review_status === 'pending';
      responses.value = responses.value.map((x) =>
        x.id === r.id
          ? {
              ...x,
              review_status: saved.review_status,
              review_reason: saved.review_reason,
              reviewed_at: saved.reviewed_at,
              reviewer_name: pending ? null : (auth.profile?.full_name ?? null),
              reviewer_email: pending ? null : (auth.profile?.email ?? null),
            }
          : x
      );
    }
    if (run !== responseRun) return true;
    refreshResponses(formId, run).then((ok) => {
      if (!ok && run === responseRun) refreshNotice.value = "Saved, but couldn't refresh the list.";
    });
    return true;
  } catch (e) {
    if (run !== responseRun) return false;
    if (e?.code === 'PT409') {
      // The member changed their answers since this list loaded: drop the decision and reload.
      rejectDlg.value?.close();
      reviewError.value = errorText(e);
      if (!(await refreshResponses(formId, run)) && run === responseRun)
        refreshNotice.value = "Couldn't refresh the list. Close and reopen it.";
    } else if (rejecting.value) rejectError.value = errorText(e);
    else reviewError.value = errorText(e);
    return false;
  } finally {
    delete saving[r.id];
  }
}

async function confirmReject() {
  const target = rejecting.value;
  const reason = rejectReason.value.trim();
  if (!target || !reason) return;
  rejectError.value = '';
  if (await review(target, 'rejected', reason)) rejectDlg.value?.close();
}

function setAdd(email, mark) {
  const next = new Map(adds.value);
  if (mark) next.set(email, mark);
  else next.delete(email);
  adds.value = next;
}
function dropUndo() {
  clearTimeout(undoTimer);
  undoable.value = null;
}
// Saved once the RPC returns; marking someone already added (another admin got there first) just
// shows their mark, with nothing to undo.
async function markAdded(r) {
  const email = normalizeEmail(r.email);
  const formId = responsesFor.value?.id;
  const run = responseRun;
  if (!formId || adding[email]) return;
  adding[email] = true;
  reviewError.value = '';
  try {
    const mark = await markFormAdded(formId, email);
    // Still applied if the dialog was reopened on the same form meanwhile.
    if (responsesFor.value?.id !== formId) return;
    setAdd(email, mark);
    if (mark?.created && run === responseRun) {
      dropUndo();
      undoable.value = { formId, email, run, label: memberName(r) || r.email, busy: false };
      undoTimer = setTimeout(dropUndo, ADD_UNDO_MS);
    }
  } catch (e) {
    if (run === responseRun) reviewError.value = errorText(e);
  } finally {
    delete adding[email];
  }
}
async function undoAdd() {
  const u = undoable.value;
  if (!u || u.busy) return;
  u.busy = true;
  clearTimeout(undoTimer);
  try {
    await undoFormAdded(u.formId, u.email);
    if (responsesFor.value?.id === u.formId) setAdd(u.email, null);
  } catch (e) {
    if (u.run === responseRun) reviewError.value = errorText(e);
  } finally {
    if (undoable.value === u) undoable.value = null;
  }
}

function downloadResponses() {
  // Exports the rows the current filters show, in the order they arrived.
  const csv = formResponsesToCsv(sortResponses(shownResponses.value, 'oldest'), {
    tracksAdds: tracksAdds.value,
  });
  downloadCsv(`${responsesFor.value.title}-responses.csv`, csv.rows, csv.columns);
}
</script>

<style scoped>
.between {
  justify-content: space-between;
  align-items: center;
}
.grp + .grp {
  margin-top: 28px;
  padding-top: 24px;
  border-top: 1px solid var(--line);
}
.editor > .adm-note {
  margin-bottom: 20px;
}
.grp .adm-kicker {
  margin-bottom: 14px;
  font-size: 12px;
  color: var(--ink-2);
}
.grp > .adm-note {
  margin-bottom: 14px;
}
.checks {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  align-self: end;
  min-height: 40px;
  gap: 10px 24px;
}
.questions {
  display: grid;
  gap: 12px;
  margin: 0 0 14px;
  padding: 0;
  list-style: none;
}
.question {
  display: grid;
  gap: 14px;
}
.question-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.question-head .adm-kicker {
  margin: 0;
}
.advanced {
  padding-top: 10px;
  border-top: 1px dashed var(--line);
}
.advanced summary {
  cursor: pointer;
  font-size: 13px;
  font-weight: 650;
  color: var(--ink-2);
}
.advanced-body {
  margin-top: 14px;
}
.push {
  margin-right: auto;
}
.foot-msg {
  flex-basis: 100%;
}
.resp-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}
.resp-bar b {
  color: var(--ink);
}
.resp-wrap {
  max-height: calc(100dvh - 220px);
  overflow: auto;
  overscroll-behavior: contain;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--card);
}
.resp {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 14px;
}
.resp th,
.resp td {
  min-width: 140px;
  max-width: 280px;
  padding: 11px 14px;
  border-bottom: 1px solid var(--line);
  text-align: left;
  vertical-align: top;
  overflow-wrap: anywhere;
  white-space: pre-line;
}
.resp tbody tr:last-child td {
  border-bottom: 0;
}
.resp th {
  position: sticky;
  top: 0;
  z-index: 2;
  padding-top: 10px;
  padding-bottom: 10px;
  background: var(--sunk);
  font-size: 12.5px;
  font-weight: 650;
  color: var(--ink-2);
}
.resp .who {
  position: sticky;
  left: 0;
  z-index: 1;
  min-width: 220px;
  background: var(--card);
}
.resp th.who {
  z-index: 3;
  background: var(--sunk);
}
.resp td.who {
  font-family: var(--mono);
  font-size: 13px;
}
.resp .when {
  min-width: 0;
  white-space: nowrap;
  color: var(--ink-2);
  font-size: 13px;
}
.none {
  color: var(--ink-3);
}
.resp-scope {
  color: var(--ink-3);
  font-size: 12px;
}
.mono {
  font-family: var(--mono);
  font-size: 13px;
}
.kind {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 6px;
  font-family: var(--font);
}
.resp-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  margin-bottom: 14px;
}
.resp-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 14px;
}
/* Who is in view: one connected control, so it reads as a single choice, not loose tags. */
.seg {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 2px;
  padding: 3px;
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  background: var(--sunk);
}
.seg button {
  min-block-size: 30px;
  min-inline-size: 24px;
  padding: 0 14px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--ink-2);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.seg button[aria-pressed='true'] {
  background: var(--mari);
  color: var(--on-mari);
}
.seg button:focus-visible {
  outline: 2px solid var(--mari-ink);
  outline-offset: 2px;
}
@media (hover: hover) {
  .seg button[aria-pressed='false']:hover {
    background: var(--mari-soft);
    color: var(--ink);
  }
}
@media (prefers-reduced-motion: no-preference) {
  .seg button {
    transition:
      background-color 0.2s,
      color 0.2s;
  }
}
/* Undo for a fresh "Mark added": pinned to the bottom of the dialog; the bar under it drains over
   the 10 seconds the Undo is offered. */
.add-toast-slot {
  position: sticky;
  bottom: 16px;
  display: flex;
  justify-content: center;
  pointer-events: none;
}
.add-toast {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
  padding: 10px 10px 10px 16px;
  overflow: hidden;
  border-radius: 12px;
  background: var(--ink);
  color: var(--paper);
  box-shadow: var(--shadow);
  font-size: 14px;
  pointer-events: auto;
}
.add-toast .adm-btn {
  color: var(--paper);
  border-color: currentColor;
}
.add-toast::after {
  content: '';
  position: absolute;
  inset: auto 0 0 0;
  height: 3px;
  background: var(--mari);
  transform-origin: left;
}
@media (prefers-reduced-motion: no-preference) {
  .add-toast::after {
    animation: add-undo-drain 10s linear forwards;
  }
}
@keyframes add-undo-drain {
  to {
    transform: scaleX(0);
  }
}
.seg .n {
  margin-left: 4px;
  font-variant-numeric: tabular-nums;
  opacity: 0.75;
}
.sort {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
}
.sort .adm-select {
  min-width: 140px;
}
.serial {
  display: inline-block;
  margin-right: 6px;
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--sunk);
  color: var(--ink-2);
  font-size: 12px;
  font-weight: 700;
}
.member-name {
  display: block;
  margin-top: 3px;
  color: var(--ink-2);
  font-family: var(--font);
  font-size: 12.5px;
}
.resp .review {
  min-width: 210px;
}
.why {
  margin: 6px 0 0;
  color: var(--verm);
  font-size: 13px;
  white-space: pre-line;
}
.by {
  margin: 4px 0 0;
  color: var(--ink-3);
  font-size: 12px;
}
.resent {
  display: block;
  margin-top: 4px;
  color: var(--ink-3);
  font-size: 12px;
}
.actions {
  margin-top: 8px;
}
.reject {
  display: grid;
  gap: 14px;
}
.reject .adm-input {
  height: auto;
  resize: vertical;
}
/* On a phone each response is a card: who, when, the decision, then every answer under its question.
   The dialog scrolls, not a box inside it. */
@media (max-width: 760px) {
  .resp-wrap {
    max-height: none;
    overflow: visible;
    border: 0;
    border-radius: 0;
    background: none;
  }
  .resp,
  .resp tbody,
  .resp td {
    display: block;
  }
  .resp thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .resp tbody tr {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
    margin-bottom: 12px;
    padding: 14px;
    border: 1px solid var(--line-strong);
    border-radius: 12px;
    background: var(--card);
  }
  .resp td,
  .resp .who,
  .resp .review {
    position: static;
    min-width: 0;
    max-width: none;
    padding: 0;
    border: 0;
    white-space: normal;
  }
  .resp td.answer {
    padding-top: 10px;
    border-top: 1px dotted var(--line);
    font-size: 15px;
    line-height: 1.45;
    white-space: pre-line;
  }
  .resp td.answer::before {
    content: attr(data-label);
    display: block;
    margin-bottom: 2px;
    font-size: 12.5px;
    font-weight: 600;
    line-height: 1.35;
    color: var(--ink-3);
  }
  .resp .member-name {
    font-size: 14px;
  }
  .resp .actions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .resp-bar .adm-note {
    flex: 1 1 0;
  }
  .resp-tools,
  .resp-filters {
    gap: 10px;
  }
  .resp-tools > .sort,
  .resp-filters > .sort {
    display: grid;
    flex: 1 1 140px;
    gap: 5px;
  }
  .resp-filters {
    flex: 1 1 140px;
  }
  .sort .adm-select {
    width: 100%;
    min-width: 0;
  }
  .file-chip,
  .file-link,
  .seg button {
    min-height: 44px;
  }
}
.add-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.banner-preview {
  margin: 0 0 12px;
  overflow: hidden;
  aspect-ratio: 3 / 1;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--paper);
}
.banner-preview img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.files {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 6px;
}
.files li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.thumb {
  width: 64px;
  height: 64px;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--paper);
  cursor: zoom-in;
}
.thumb img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.file-chip,
.file-link {
  min-height: 32px;
  padding: 0 10px;
  border-radius: 99px;
  font: inherit;
  font-size: 13px;
  font-weight: 650;
  display: inline-flex;
  align-items: center;
}
.file-chip {
  border: 1px solid var(--line-strong);
  background: var(--paper);
  color: var(--ink);
  cursor: pointer;
}
.file-link {
  color: var(--mari-ink);
}
.file-err {
  font-size: 13px;
  color: var(--verm);
}
.file-wait {
  font-size: 13px;
  color: var(--ink-3);
}
.viewer-img {
  display: block;
  max-width: 100%;
  height: auto;
  margin: 0 auto;
}
.filters .grow {
  flex: 1 1 240px;
}
.btn-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.45em;
  height: 1.45em;
  padding: 0 0.42em;
  margin-left: 0.4em;
  border-radius: 99px;
  background: var(--sunk);
  color: var(--ink);
  font-size: 11px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}
.btn-count.zero {
  color: var(--ink-3);
  font-weight: 600;
}
.adm-empty .adm-btn {
  margin-left: 8px;
}
</style>
