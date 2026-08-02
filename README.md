# AI Look

移动端电子穿搭手帐。每本手帐包含一组全身穿搭图片，可分别翻动头部、上身、下身和鞋履区域进行混搭。

## 本地运行

```bash
python3 -m http.server 4173
```

访问 <http://127.0.0.1:4173>。

## 项目结构

- `index.html`：页面结构
- `styles.css`：手绘拟物界面与分区布局
- `app.js`：多手帐状态管理和 Turn.js 翻页交互
- `assets/journals.json`：手帐图片列表及颈、髋、脚踝分区配置
- `assets/outfits/`、`assets/journals/`：穿搭图片资源

页面通过 CDN 加载 jQuery 和 Turn.js。
