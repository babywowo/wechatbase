Page({
  data: {
    item: null,
  },
  onLoad(query) {
    if (query.item) {
      this.setData({ item: JSON.parse(decodeURIComponent(query.item)) });
    }
  },
});
