import { Link } from "react-router-dom";
import { Button, Result } from "antd";

const Dashboard = () => (
  <Result
    title="FastAPI Admin"
    subTitle="欢迎使用后台管理系统"
    extra={
      <Link to="/admin">
        <Button type="primary" size="large">
          进入后台
        </Button>
      </Link>
    }
  />
);

export default Dashboard;
