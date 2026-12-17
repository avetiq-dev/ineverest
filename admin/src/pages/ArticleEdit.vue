<script setup>
import { computed, onMounted, ref } from "vue";
import { useRoute } from "vue-router";
import { api } from "../lib/api.js";
import { adminHref } from "../lib/url.js";
import { authState } from "../lib/auth.js";
import { emptyArticleContent, emptyArticleImages, localeLabels, parseJson } from "../lib/content.js";
import ArticleImage from "../components/ArticleImage.vue";

const route = useRoute();
const articleId = computed(() => (route.name === "article-edit" ? route.params.id : null));

const locales = authState.locales;
const categories = ref([]);
const slug = ref("");
const categoryId = ref("");
const published = ref(true);
const showImages = ref(false);
const content = ref(emptyArticleContent(locales));
const activeLocale = ref(locales[0]);
const error = ref("");
const saving = ref(false);
const loading = ref(!!articleId.value);

const current = computed(() => content.value[activeLocale.value]);
const uploadingKey = ref("");

async function handleImageUpload(e, onDone) {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  error.value = "";
  uploadingKey.value = e.target.dataset.key || "upload";
  try {
    const data = await api.uploadArticleImage(file);
    onDone(data.imageUrl);
  } catch (err) {
    error.value = err.message || "Failed to upload image";
  } finally {
    uploadingKey.value = "";
  }
}

onMounted(async () => {
  categories.value = await api.getCategories();

  if (articleId.value) {
    const article = await api.getArticle(articleId.value);
    slug.value = article.slug;
    categoryId.value = article.categoryId;
    published.value = !!article.published;
    showImages.value = !!article.showImages;
    content.value = parseJson(article.content, emptyArticleContent(locales));
    loading.value = false;
  } else if (!categoryId.value && categories.value.length > 0) {
    categoryId.value = categories.value[0].id;
  }
});

function categoryName(c) {
  return parseJson(c.translations, {})[locales[0]]?.name || c.slug;
}

function updateField(field, value) {
  content.value = {
    ...content.value,
    [activeLocale.value]: { ...content.value[activeLocale.value], [field]: value },
  };
}

function updateSection(index, field, value) {
  const sections = [...content.value[activeLocale.value].sections];
  sections[index] = { ...sections[index], [field]: value };
  content.value = {
    ...content.value,
    [activeLocale.value]: { ...content.value[activeLocale.value], sections },
  };
}

function updateCoverImage(value) {
  content.value = {
    ...content.value,
    images: { ...(content.value.images ?? emptyArticleImages()), cover: value },
  };
}

function updateSectionImage(index, value) {
  const images = content.value.images ?? emptyArticleImages();
  const sections = [...images.sections];
  sections[index] = value;
  content.value = { ...content.value, images: { ...images, sections } };
}

function updateItem(index, field, value) {
  const items = [...(content.value[activeLocale.value].items ?? [])];
  items[index] = { ...items[index], [field]: value };
  content.value = {
    ...content.value,
    [activeLocale.value]: { ...content.value[activeLocale.value], items },
  };
}

function updateItemImage(index, value) {
  const images = content.value.images ?? emptyArticleImages();
  const items = [...(images.items ?? [])];
  items[index] = value;
  content.value = { ...content.value, images: { ...images, items } };
}

function addItem() {
  const next = { ...content.value };
  for (const l of locales) {
    next[l] = { ...next[l], items: [...(next[l].items ?? []), { name: "", description: "" }] };
  }
  const images = content.value.images ?? emptyArticleImages();
  next.images = { ...images, items: [...(images.items ?? []), ""] };
  content.value = next;
}

function removeItem(index) {
  const next = { ...content.value };
  for (const l of locales) {
    next[l] = { ...next[l], items: (next[l].items ?? []).filter((_, i) => i !== index) };
  }
  const images = content.value.images ?? emptyArticleImages();
  next.images = { ...images, items: (images.items ?? []).filter((_, i) => i !== index) };
  content.value = next;
}

async function handleSubmit() {
  error.value = "";
  saving.value = true;
  const payload = {
    slug: slug.value,
    categoryId: categoryId.value,
    content: content.value,
    published: published.value,
    showImages: showImages.value,
  };
  try {
    if (articleId.value) {
      await api.updateArticle(articleId.value, payload);
    } else {
      await api.createArticle(payload);
    }
    window.location.href = adminHref("/articles");
  } catch (e) {
    error.value = e.message || "Failed to save article";
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <h1 class="text-2xl font-bold text-slate-900">{{ articleId ? "Edit Article" : "New Article" }}</h1>

    <p v-if="loading" class="text-sm text-slate-500">Loading…</p>

    <form v-else @submit.prevent="handleSubmit" class="flex flex-col gap-6">
      <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <div class="flex flex-col gap-1">
          <label class="text-xs font-medium text-slate-600">Slug</label>
          <input class="border border-slate-300 rounded-md px-2 py-1.5 text-sm" v-model="slug" required />
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-xs font-medium text-slate-600">Category</label>
          <select class="border border-slate-300 rounded-md px-2 py-1.5 text-sm" v-model="categoryId" required>
            <option v-for="c in categories" :key="c.id" :value="c.id">{{ categoryName(c) }}</option>
          </select>
        </div>
        <div class="flex items-end gap-2">
          <input id="published" type="checkbox" v-model="published" />
          <label for="published" class="text-sm text-slate-700">Published</label>
        </div>
        <div class="flex items-end gap-2">
          <input id="showImages" type="checkbox" v-model="showImages" />
          <label for="showImages" class="text-sm text-slate-700">Show images</label>
        </div>
      </div>

      <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 grid grid-cols-1 md:grid-cols-[2fr_1fr] gap-4 items-start">
        <div class="flex flex-col gap-1">
          <label class="text-xs font-medium text-slate-600">Cover image</label>
          <div class="flex items-center gap-2">
            <label class="shrink-0 text-xs font-semibold text-indigo-600 border border-indigo-200 rounded-md px-3 py-1.5 cursor-pointer hover:bg-indigo-50">
              {{ uploadingKey === 'cover' ? "Uploading..." : content.images?.cover ? "Change file" : "Upload file" }}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"
                class="hidden"
                data-key="cover"
                @change="handleImageUpload($event, updateCoverImage)"
                :disabled="uploadingKey === 'cover'"
              />
            </label>
            <span class="text-xs text-slate-500 truncate">{{ content.images?.cover || "No file selected" }}</span>
          </div>
          <p class="text-xs text-slate-400 mt-1">
            Shown on the article card and at the top of the article. Shared across all languages.
          </p>
        </div>
        <ArticleImage :src="content.images?.cover" alt="Cover preview" aspect="aspect-[16/10]" />
      </div>

      <div class="flex flex-wrap gap-2">
        <button
          v-for="l in locales"
          :key="l"
          type="button"
          @click="activeLocale = l"
          class="px-3 py-1.5 rounded-md text-sm font-medium"
          :class="activeLocale === l ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-300 text-slate-700'"
        >
          {{ localeLabels[l] }}
        </button>
      </div>

      <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col gap-4">
        <div class="flex flex-col gap-1">
          <label class="text-xs font-medium text-slate-600">Title</label>
          <input
            class="border border-slate-300 rounded-md px-2 py-1.5 text-sm"
            :value="current.title"
            @input="updateField('title', $event.target.value)"
            required
          />
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-xs font-medium text-slate-600">Intro text</label>
          <textarea
            class="border border-slate-300 rounded-md px-2 py-1.5 text-sm min-h-20"
            :value="current.intro"
            @input="updateField('intro', $event.target.value)"
            required
          ></textarea>
        </div>

        <div v-for="(section, i) in current.sections" :key="i" class="border-t border-slate-100 pt-4 flex flex-col gap-2">
          <p class="text-xs font-semibold text-slate-400">Section {{ i + 1 }}</p>
          <div class="flex flex-col gap-1">
            <label class="text-xs font-medium text-slate-600">Subtitle</label>
            <input
              class="border border-slate-300 rounded-md px-2 py-1.5 text-sm"
              :value="section.subtitle"
              @input="updateSection(i, 'subtitle', $event.target.value)"
              required
            />
          </div>
          <div class="flex flex-col gap-1">
            <label class="text-xs font-medium text-slate-600">Text</label>
            <textarea
              class="border border-slate-300 rounded-md px-2 py-1.5 text-sm min-h-24"
              :value="section.text"
              @input="updateSection(i, 'text', $event.target.value)"
              required
            ></textarea>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-[2fr_1fr] gap-3 items-start">
            <div class="flex flex-col gap-1">
              <label class="text-xs font-medium text-slate-600">
                Section {{ i + 1 }} image (shared across languages)
              </label>
              <div class="flex items-center gap-2">
                <label class="shrink-0 text-xs font-semibold text-indigo-600 border border-indigo-200 rounded-md px-3 py-1.5 cursor-pointer hover:bg-indigo-50">
                  {{ uploadingKey === `section-${i}` ? "Uploading..." : content.images?.sections?.[i] ? "Change file" : "Upload file" }}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"
                    class="hidden"
                    :data-key="`section-${i}`"
                    @change="handleImageUpload($event, (url) => updateSectionImage(i, url))"
                    :disabled="uploadingKey === `section-${i}`"
                  />
                </label>
                <span class="text-xs text-slate-500 truncate">{{ content.images?.sections?.[i] || "No file selected" }}</span>
              </div>
            </div>
            <ArticleImage :src="content.images?.sections?.[i]" :alt="`Section ${i + 1} preview`" />
          </div>
        </div>
      </div>

      <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col gap-4">
        <div class="flex items-center justify-between">
          <p class="text-sm font-semibold text-slate-700">Gift items ({{ (current.items ?? []).length }})</p>
          <button
            type="button"
            @click="addItem"
            class="bg-indigo-600 text-white rounded-md px-3 py-1 text-xs font-semibold hover:bg-indigo-700"
          >
            Add item
          </button>
        </div>

        <div v-for="(item, i) in current.items ?? []" :key="i" class="border-t border-slate-100 pt-4 flex flex-col gap-2">
          <div class="flex items-center justify-between">
            <p class="text-xs font-semibold text-slate-400">Item {{ i + 1 }}</p>
            <button type="button" @click="removeItem(i)" class="text-xs font-medium text-red-600 hover:underline">
              Remove
            </button>
          </div>
          <div class="flex flex-col gap-1">
            <label class="text-xs font-medium text-slate-600">Name</label>
            <input
              class="border border-slate-300 rounded-md px-2 py-1.5 text-sm"
              :value="item.name"
              @input="updateItem(i, 'name', $event.target.value)"
              required
            />
          </div>
          <div class="flex flex-col gap-1">
            <label class="text-xs font-medium text-slate-600">Description</label>
            <textarea
              class="border border-slate-300 rounded-md px-2 py-1.5 text-sm min-h-16"
              :value="item.description"
              @input="updateItem(i, 'description', $event.target.value)"
              required
            ></textarea>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-[2fr_1fr] gap-3 items-start">
            <div class="flex flex-col gap-1">
              <label class="text-xs font-medium text-slate-600">
                Item {{ i + 1 }} image (shared across languages)
              </label>
              <div class="flex items-center gap-2">
                <label class="shrink-0 text-xs font-semibold text-indigo-600 border border-indigo-200 rounded-md px-3 py-1.5 cursor-pointer hover:bg-indigo-50">
                  {{ uploadingKey === `item-${i}` ? "Uploading..." : content.images?.items?.[i] ? "Change file" : "Upload file" }}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"
                    class="hidden"
                    :data-key="`item-${i}`"
                    @change="handleImageUpload($event, (url) => updateItemImage(i, url))"
                    :disabled="uploadingKey === `item-${i}`"
                  />
                </label>
                <span class="text-xs text-slate-500 truncate">{{ content.images?.items?.[i] || "No file selected" }}</span>
              </div>
            </div>
            <ArticleImage :src="content.images?.items?.[i]" :alt="`Item ${i + 1} preview`" aspect="aspect-[4/3]" />
          </div>
        </div>
      </div>

      <p v-if="error" class="text-sm text-red-600">{{ error }}</p>

      <div>
        <button
          type="submit"
          :disabled="saving"
          class="w-full sm:w-auto bg-indigo-600 text-white rounded-md px-5 py-2.5 sm:py-2 text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50"
        >
          {{ saving ? "Saving..." : "Save article" }}
        </button>
      </div>
    </form>
  </div>
</template>
