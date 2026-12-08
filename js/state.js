// PHẦN CHUNG (Student 1): dữ liệu và trạng thái dùng chung cho cả 3 view.
// Các view chỉ ĐỌC trạng thái và chỉ ĐỔI trạng thái qua App.setState().
window.App = (() => {
  const data = window.HEALTH_DATA;
  const SEXES = ["both", "female", "male"];

  // 1. Tính gap = LE − HALE một lần khi tải trang. Thiếu dữ liệu thì giữ null.
  data.forEach(d => {
    d.gap = {};
    SEXES.forEach(s => {
      d.gap[s] = d.le[s] == null || d.hale[s] == null ? null : d.le[s] - d.hale[s];
    });
  });

  // 2. Bảng tra nhanh theo "mã nước|năm" và danh sách nước, năm.
  const index = new Map(data.map(d => [`${d.iso3}|${d.year}`, d]));
  const countries = [...new Map(data.map(d => [d.iso3, d.country]))]
    .map(([iso3, name]) => ({ iso3, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const years = [...new Set(data.map(d => d.year))].sort((a, b) => a - b);

  // 3. Trạng thái dùng chung. Đổi view thì các lựa chọn vẫn được giữ.
  const state = {
    view: "A",
    sex: "both",
    year: years[years.length - 1],
    focusCountry: "VNM",
    compareCountries: ["VNM", "JPN", "USA", "AUS", "LSO"],
    sortBy: "gap",
  };
  const listeners = [];
  const views = {};

  const getState = () => ({ ...state, compareCountries: [...state.compareCountries] });
  const setState = changes => {
    Object.assign(state, changes);
    listeners.forEach(fn => fn(getState(), changes));
  };

  return {
    data, countries, years, views, getState, setState,
    subscribe: fn => listeners.push(fn),
    getRecord: (iso3, year) => index.get(`${iso3}|${year}`) || null,
    getSeries: iso3 => years.map(y => index.get(`${iso3}|${y}`)),   // 22 năm của 1 nước
    getName: iso3 => countries.find(c => c.iso3 === iso3)?.name ?? iso3,
    openCountry: iso3 => setState({ view: "A", focusCountry: iso3 }), // bản đồ dùng khi click
    registerView: (key, view) => { views[key] = view; },
  };
})();
