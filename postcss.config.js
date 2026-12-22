export default {
  plugins: {
    autoprefixer: {}, // Tự động thêm prefix cho trình duyệt
    cssnano: { 
      preset: [
        'default', 
        { discardComments: { removeAll: true } } // Xóa sạch mọi comment liên quan đến map
      ] 
    }
  }
}
